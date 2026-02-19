import { Component, OnInit } from '@angular/core';
import { PayrollViewService } from '../servicesFiles/payrollview.service';
import { AuthService } from '../servicesFiles/auth.service';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import autoTable from 'jspdf-autotable';
import { Workbook } from 'exceljs';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';

declare var require: any;
declare var bootstrap: any;

@Component({
  selector: 'app-payrollview',
  standalone: false,
  templateUrl: './payrollview.component.html',
  styleUrl: './payrollview.component.scss'
})
export class PayrollviewComponent implements OnInit {
  // This property will now be controlled automatically by the LoadingService
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  payrolls: any[] = [];
  // incentives: number = 0;
  totalCTC: number = 0;
  userId!: number;
  errorMessage: string = '';
  salaryComponents: any = null; // This will store the *base* salary template
  employeeDetails: any = null;
  employeeName: string = '';
  onboardingDetails: any;
  // Modal related properties
  selectedPayroll: any = null;
  selectedMonth: string = '';
  selectedYear: string = '';
  availableYears: string[] = [];
  filteredSalaryComponents: any = null; // This will hold the *display* components
  payrollModal: any = null;


  constructor(
    private payrollService: PayrollViewService,
    private authService: AuthService,
    private loadingService: LoadingService
  ) { }

  ngOnInit(): void {
    // Subscribe to the loading service to automatically update the isLoading flag
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    const user = this.authService.getUserData();
    if (user) {
      this.userId = user.id;
      this.employeeDetails = user;
    }

    this.loadPayrollData();
    this.initializeAvailableYears();
  }

  loadPayrollData(): void {
    this.payrollService.getPayrollDetails(this.userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const data = response.data;

          // --- LOGIC CHANGE ---
          // The LOP logic is *removed* from here. We do it later.
          // --- END CHANGE ---

          this.employeeName = data.employee_name || data.emp_name;
          this.payrolls = data.payrolls;
          // this.incentives = response.data.incentives;
          this.totalCTC = response.data.total_ctc;

          // This is now our "base template"
          this.salaryComponents = response.data.salary_components;

          this.employeeDetails = response.data.employee_details;
          this.onboardingDetails = response.data.onboarding_details;

          // Set first payroll as selected by default
          if (this.payrolls.length > 0) {
            this.selectedPayroll = this.payrolls[0];
            // --- LOGIC CHANGE ---
            // Call the new function to set components for this specific payroll
            this.updateFilteredComponents(this.selectedPayroll);
            // --- END CHANGE ---
          } else {
            // No payrolls, set empty
            this.filteredSalaryComponents = { earnings: [], deductions: [] };
          }
        }
      },
      error: (err) => {
        console.error('Failed to load payroll details:', err);
        this.errorMessage = 'Failed to load payroll details';
      }
    });
  }

  initializeAvailableYears(): void {
    const currentYear = new Date().getFullYear();
    for (let year = currentYear - 5; year <= currentYear + 1; year++) {
      this.availableYears.push(year.toString());
    }
  }

  // Calculate total payroll cost
  getTotalPayrollCost(): number {
    if (!this.payrolls || this.payrolls.length === 0) return 0;
    const netSalary = Number(this.payrolls[0]?.total_salary) || 0;
    return netSalary;
  }

  // --- NEW FUNCTION ---
  /**
   * Updates the 'filteredSalaryComponents' based on a specific payroll record.
   * This correctly applies LOP deductions only for that payroll.
   */
  updateFilteredComponents(payroll: any): void {
    // If no payroll or no base components, set to empty
    if (!payroll || !this.salaryComponents) {
      this.filteredSalaryComponents = { earnings: [], deductions: [] };
      return;
    }

    // Create a deep copy to avoid modifying the original 'salaryComponents' template
    const components = JSON.parse(JSON.stringify(this.salaryComponents));

    // NEW LOGIC TO ADD LOP DEDUCTION - applied to the *selected* payroll
    const lopAmount = parseFloat(payroll.total_deductions);
    const lopDays = payroll.lop;

    // Check if LOP exists and is a positive number
    if (lopDays > 0 && lopAmount > 0) {
      // Check if an LOP entry *already* exists in the base template
      const lopExists = components.deductions.some(
        (d: any) => d.component.toUpperCase().includes('LOP')
      );

      // If it doesn't exist, add it
      if (!lopExists) {
        components.deductions.push({
          component: `LOP (${lopDays} Day/s)`,
          amount: lopAmount
        });
      }
    }

    // Set the global filtered components to our new computed object
    this.filteredSalaryComponents = components;
  }

  // --- MODIFIED FUNCTION ---
  openPayrollDetailsModal(payroll: any): void {
    this.selectedPayroll = payroll;

    // --- LOGIC CHANGE ---
    // Use the new function to build components for *this* payroll
    this.updateFilteredComponents(payroll);
    // --- END CHANGE ---

    this.resetFilters(); // This will clear dropdowns, which is correct

    // Initialize Bootstrap modal
    const modalElement = document.getElementById('payrollDetailsModal');
    if (modalElement) {
      this.payrollModal = new bootstrap.Modal(modalElement);
      this.payrollModal.show();
    }
  }

  // --- MODIFIED FUNCTION (Complete Rewrite) ---
  filterPayrollByMonth(): void {
    // 1. If both filters are empty, treat it as a reset
    if (!this.selectedMonth && !this.selectedYear) {
      this.resetFilters();
      return;
    }

    // 2. Find the first payroll that matches the filter criteria
    const foundPayroll = this.payrolls.find(p => {
      const payrollDate = new Date(p.date);
      const payrollMonth = (payrollDate.getMonth() + 1).toString().padStart(2, '0');
      const payrollYear = payrollDate.getFullYear().toString();

      // Check for match. If a filter is not selected, it counts as a match.
      const monthMatch = !this.selectedMonth || (payrollMonth === this.selectedMonth);
      const yearMatch = !this.selectedYear || (payrollYear === this.selectedYear);

      return monthMatch && yearMatch;
    });

    // 3. Update the modal based on what was found
    if (foundPayroll) {
      // SUCCESS: We found a payroll. Update all modal data.
      this.selectedPayroll = foundPayroll;
      this.updateFilteredComponents(foundPayroll);
    } else {
      // NO MATCH: No payroll found (e.g., user selected "May 2025")
      // Create a "dummy" payroll object to show "No Record" and 0s
      // This prevents the *ngIf="selectedPayroll" from breaking the modal
      this.selectedPayroll = {
        date: '',
        designation: this.employeeDetails?.designation || 'N/A',
        status: 'No Record Found',
        gross: 0,
        total_salary: 0,
        lop: 0,
        total_deductions: 0
      };
      // And clear the component tables
      this.updateFilteredComponents(null); // 'null' will set components to empty
    }
  }

  // --- MODIFIED FUNCTION ---
  resetFilters(): void {
    this.selectedMonth = '';
    this.selectedYear = '';

    // --- LOGIC CHANGE ---
    // Reset to the *first* payroll in the list (the default state)
    if (this.payrolls.length > 0) {
      this.selectedPayroll = this.payrolls[0];
      this.updateFilteredComponents(this.selectedPayroll);
    } else {
      // Handle case where there are no payrolls at all
      this.selectedPayroll = null;
      this.updateFilteredComponents(null);
    }
    // --- END CHANGE ---
  }

  getTotalEarnings(): number {
    // This function seems unused, but we'll leave it
    if (!this.salaryComponents?.earnings) return 0;
    return this.salaryComponents.earnings.reduce((total: number, earning: any) =>
      total + (earning.amount || 0), 0
    );
  }

  getTotalDeductions(): number {
    // This function seems unused, but we'll leave it
    if (!this.salaryComponents?.deductions) return 0;
    return this.salaryComponents.deductions.reduce((total: number, deduction: any) =>
      total + (deduction.amount || 0), 0
    );
  }

  getFilteredTotalEarnings(): number {
    if (!this.filteredSalaryComponents?.earnings) return 0;
    return this.filteredSalaryComponents.earnings.reduce((total: number, earning: any) =>
      total + (Number(earning.amount) || 0), 0 // Ensure 'amount' is treated as a number
    );
  }

  getFilteredTotalDeductions(): number {
    if (!this.filteredSalaryComponents?.deductions) return 0;
    return this.filteredSalaryComponents.deductions.reduce((total: number, deduction: any) =>
      total + (Number(deduction.amount) || 0), 0 // Ensure 'amount' is treated as a number
    );
  }


  async getBase64ImageFromURL(url: string): Promise<string> {
    // 1. Try Direct Load (with CORS headers)
    try {
      return await this.loadImageDirectly(url);
    } catch (directError) {
      console.warn("Direct image load failed (CORS?), trying proxy...", directError);

      // 2. Fallback to Backend Proxy
      try {
        return await this.loadImageViaProxy(url);
      } catch (proxyError) {
        console.error("Proxy image load failed as well:", proxyError);
        throw proxyError;
      }
    }
  }

  loadImageDirectly(url: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.setAttribute('crossOrigin', 'anonymous');
      const corsUrl = url + (url.includes('?') ? '&' : '?') + 't=' + new Date().getTime();

      // Timeout safety: if image hangs, reject faster so we can try proxy
      const timer = setTimeout(() => reject(new Error('Image load timeout')), 2000);

      img.onload = () => {
        clearTimeout(timer);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          try {
            const dataURL = canvas.toDataURL('image/png');
            resolve(dataURL);
          } catch (e) {
            reject(e);
          }
        } else {
          reject(new Error('Could not get canvas context'));
        }
      };

      img.onerror = (error) => {
        clearTimeout(timer);
        reject(new Error(`Failed to load image from ${corsUrl}`));
      };

      img.src = corsUrl;
    });
  }

  loadImageViaProxy(url: string): Promise<string> {
    return new Promise((resolve, reject) => {
      this.payrollService.fetchImageProxy(url).subscribe({
        next: (res) => {
          if (res.status === 'Success' && res.base64) {
            resolve(res.base64);
          } else {
            reject(new Error('Proxy returned invalid data'));
          }
        },
        error: (err) => reject(err)
      });
    });
  }




  async downloadPayrollPdf(): Promise<void> {
    const doc = new jsPDF();
    const payroll = this.selectedPayroll;

    // Fallback for when no payroll is selected (e.g., after a failed filter)
    if (!payroll) {
      doc.text("No payroll data selected.", 14, 15);
      doc.save("No_Data.pdf");
      return;
    }

    const employeeData = this.employeeDetails;
    // Prioritize 'logo' over 'brand_logo'
    let logoValue = this.employeeDetails?.admin_user?.logo || this.employeeDetails?.admin_user?.brand_logo;
    let companyLogoUrl = '';

    // --- Header (Left Aligned) ---
    doc.setFontSize(18);
    doc.setTextColor(40, 40, 40);
    doc.setFont('helvetica', 'bold'); // Set to normal for the first part
    doc.text('PAYROLL', 14, 15);

    const payPeriod = (payroll.month || '').toUpperCase();
    if (payPeriod) {
      const payrollTextWidth = doc.getTextWidth('PAYROLL');
      const xPositionForPeriod = 14 + payrollTextWidth + 2;

      doc.setFontSize(17);
      doc.setTextColor(90, 90, 90);
      doc.setFont('helvetica', 'normal');
      doc.text(` ${payPeriod}`, xPositionForPeriod, 15);
    }

    // Reset font to avoid carrying 'bold' to the next text elements
    doc.setFont('helvetica', 'normal');
    // Fallback: Check localStorage if logo is missing in current state
    if (!logoValue) {
      try {
        const userData = localStorage.getItem('userData');
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          // Check possible locations for the logo
          const adminUser = parsedUserData?.admin_user || parsedUserData?.employee_details?.admin_user;
          // Prioritize logo here as well
          logoValue = adminUser?.logo || adminUser?.brand_logo;
        }
      } catch (error) {
        console.error('Error parsing userData from localStorage for logo:', error);
      }
    }

    if (logoValue) {
      // Check if the logo value is already a full URL
      if (logoValue.startsWith('http')) {
        companyLogoUrl = logoValue; // Use the full URL directly
      }
    }
    if (companyLogoUrl) {
      try {
        const base64 = await this.getBase64ImageFromURL(companyLogoUrl);
        doc.addImage(base64, "PNG", 150, 10, 40, 40); // smaller width/height for testing
      } catch (err) {
        console.error("⚠️ Error loading logo:", err);
      }
    }
    // Handle Base64 directly
    else if (logoValue.startsWith('data:image')) {
      try {
        doc.addImage(logoValue, "PNG", 150, 10, 40, 20);
      } catch (err) {
        console.error("⚠️ Error adding Base64 logo:", err);
      }
    }

    let companyAddress = this.employeeDetails?.admin_user?.address || 'Company Address Not Available';

    // If address is not found in employeeDetails, get it directly from localStorage
    if (companyAddress === 'Company Address Not Available') {
      try {
        const userData = localStorage.getItem('userData');
        if (userData) {
          const parsedUserData = JSON.parse(userData);
          companyAddress = parsedUserData?.admin_user?.address || 'Company Address Not Available';
        }
      } catch (error) {
        console.error('Error parsing userData from localStorage:', error);
      }
    }

    // --- Company Info ---
    // Company Name
    const companyName = (this.employeeDetails?.admin_user?.company_name || 'Thikse Software Solution Private Limited').toUpperCase();
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    doc.setFont('helvetica', 'bold');
    doc.text(companyName, 14, 28);

    // Address
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    doc.setFont('helvetica', 'bold');

    const maxAddressWidth = 90;
    const wrappedAddress = doc.splitTextToSize(companyAddress.toUpperCase(), maxAddressWidth);
    doc.text(wrappedAddress, 14, 34);

    // --- Employee Name ---
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text(`${this.employeeName}`.toUpperCase(), 14, 50);

    // Top horizontal line
    doc.setLineWidth(0.5);
    doc.line(14, 52, 200, 52);

    // --- Enhanced Employee Details Grid (Similar to downloadPayslip) ---
    autoTable(doc, {
      startY: 55,
      theme: 'plain',
      styles: {
        cellPadding: { top: 2, right: 2, bottom: 5, left: 2 },
        // This style applies a bottom line to ALL cells by default
        lineWidth: { bottom: 0.2 },
        lineColor: [200, 200, 200],
        minCellHeight: 14
      },
      columnStyles: {
        0: { cellWidth: 46 },
        1: { cellWidth: 46 },
        2: { cellWidth: 46 },
        3: { cellWidth: 46 },
      },
      body: [
        [
          `Employee ID\n${employeeData.emp_id || 'N/A'}`,
          `Employee Name\n${this.employeeName}`,
          `Designation\n${payroll?.designation || this.employeeDetails?.designation || 'N/A'}`,
          `Date of Joining\n${this.employeeDetails?.date_of_joining || 'N/A'}`
        ],
        [
          `Pay Period\n${(payroll?.month || 'N/A').toUpperCase()}`,
          `Pay Date\n${payroll?.date || 'N/A'}`,
          `PF A/C No.\n${this.onboardingDetails?.pf_account_no || this.employeeDetails?.pf_account_no || 'N/A'}`,
          `UAN\n${this.onboardingDetails?.uan || this.employeeDetails?.uan || 'N/A'}`
        ],
        [
          `Paid Days\n${payroll?.total_paid_days || payroll?.paid_days || '30'}`,
          `LOP Days\n${payroll?.lop || payroll?.lop_days || '0'}`,
          ''
        ]
      ],
      // CHANGE IS HERE
      willDrawCell: (data) => {
        if (data.section === 'body') {
          const isLastRow = data.row.index === data.table.body.length - 1;
          // If the cell is empty OR it's in the last row, remove its border
          if (data.cell.raw === '' || isLastRow) {
            data.cell.styles.lineWidth = 0;
          }
        }
      },
      didDrawCell: (data) => {
        if (data.section === 'body') {
          // Draw bottom line for first two rows
          if (data.row.index === 0 || data.row.index === 1) {
            doc.setDrawColor(200, 200, 200); // Light gray
            doc.setLineWidth(0.1);
            doc.line(
              data.cell.x,
              data.cell.y + data.cell.height,
              data.cell.x + data.cell.width,
              data.cell.y + data.cell.height
            );
          }
        }
        if (data.section === 'body' && data.cell.text && data.cell.text[0].includes('\n')) {
          const [label, value] = data.cell.text[0].split('\n');
          doc.setFillColor(255, 255, 255);
          doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
          const textX = data.cell.x + data.cell.padding('left');
          const textY = data.cell.y + data.cell.padding('top');
          doc.setFontSize(9);
          doc.setTextColor(100, 100, 100);
          doc.setFont('helvetica', 'normal');
          doc.text(label, textX, textY + 2);
          doc.setFontSize(10);
          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'bold');
          doc.text(value, textX, textY + 8);
        }
      }
    });

    // Divider line
    doc.setLineWidth(0.5);
    doc.line(14, (doc as any).lastAutoTable.finalY + 2, 200, (doc as any).lastAutoTable.finalY + 2);

    let y = (doc as any).lastAutoTable.finalY + 10;

    // --- Earnings & Deductions Side by Side ---
    doc.setFontSize(14);
    doc.text('Earnings', 14, y);
    doc.text('Deductions', 115, y);

    // Earnings Table
    autoTable(doc, {
      startY: y + 5,
      margin: { left: 14 },
      tableWidth: 90,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
      columnStyles: {
        0: { cellWidth: 55, halign: 'left' },
        1: { cellWidth: 35, halign: 'right' },
      },
      body: [
        ['Component', 'Amount'],
        ...this.filteredSalaryComponents?.earnings.map((e: any) => [
          e.component,
          `Rs. ${Number(e.amount).toFixed(2)}`,
        ]),
        [
          { content: `Total Earnings (A)`, styles: { fontStyle: 'bold' } },
          { content: `Rs. ${this.getFilteredTotalEarnings().toFixed(2)}`, styles: { fontStyle: 'bold' } },
        ],
      ],
    });

    // Deductions Table
    autoTable(doc, {
      startY: y + 5,
      margin: { left: 115 },
      tableWidth: 90,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
      columnStyles: {
        0: { cellWidth: 55, halign: 'left' },
        1: { cellWidth: 35, halign: 'right' },
      },
      body: [
        ['Component', 'Amount'],
        ...this.filteredSalaryComponents?.deductions.map((d: any) => [
          d.component,
          `Rs. ${Number(d.amount).toFixed(2)}`,
        ]),
        [
          { content: `Total Deductions (B)`, styles: { fontStyle: 'bold' } },
          { content: `Rs. ${this.getFilteredTotalDeductions().toFixed(2)}`, styles: { fontStyle: 'bold' } },
        ],
      ],
    });

    // Vertical divider
    doc.setLineWidth(0.5);
    doc.line(110, y - 2, 110, (doc as any).lastAutoTable.finalY + 2);

    // FIX: Add more spacing before the Summary section
    y = (doc as any).lastAutoTable.finalY + 20;
    // --- Summary Section (Styled like Employee Details Grid) ---
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('SUMMARY', 14, y);

    // Top horizontal line
    doc.setLineWidth(0.5);
    doc.line(14, y + 2, 200, y + 2);

    autoTable(doc, {
      startY: y + 5,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
      columnStyles: {
        0: { cellWidth: 48, halign: 'left' },
        1: { cellWidth: 48, halign: 'left' },
        2: { cellWidth: 48, halign: 'left' },
        3: { cellWidth: 48, halign: 'left' },
      },
      body: [['Total Earnings', 'Total Deductions', 'Net Salary', 'Annual CTC']],
    });

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY,
      theme: 'plain',
      styles: { fontSize: 10, cellPadding: 2, lineWidth: 0, textColor: [0, 0, 0], fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 48, halign: 'left' },
        1: { cellWidth: 48, halign: 'left' },
        2: { cellWidth: 48, halign: 'left' },
        3: { cellWidth: 48, halign: 'left' },
      },
      body: [[
        `Rs. ${this.getFilteredTotalEarnings().toFixed(2)}`,
        `Rs. ${this.getFilteredTotalDeductions().toFixed(2)}`,
        `Rs. ${Number(payroll?.total_salary).toFixed(2)}`,
        `Rs. ${Number(this.totalCTC).toFixed(2)}`,
      ]],
    });

    // --- Net Pay Section with Background ---
    let yPosition = (doc as any).lastAutoTable.finalY + 10;

    // Formatting helper
    const formatCurrency = (amount: any): string => {
      const num = Number(amount) || 0;
      return `Rs. ${num.toFixed(2)}`;
    };
    const netSalary = Number(payroll?.total_salary) || 0;
    const netPay = formatCurrency(netSalary);

    // Helper needed for words inside this function scope as it's defined below in original code
    // Moving helper function up
    const numberToWordsLocal = (num: number): string => {
      const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
      const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
      num = Math.round(num);
      if (num < 20) return a[num];
      if (num < 100) return b[Math.floor(num / 10)] + (num % 10 ? ' ' + a[num % 10] : '');
      if (num < 1000) return a[Math.floor(num / 100)] + ' Hundred ' + (num % 100 ? numberToWordsLocal(num % 100) : '');
      if (num < 100000) return numberToWordsLocal(Math.floor(num / 1000)) + ' Thousand ' + (num % 1000 ? numberToWordsLocal(num % 1000) : '');
      if (num < 10000000) return numberToWordsLocal(Math.floor(num / 100000)) + ' Lakh ' + (num % 100000 ? numberToWordsLocal(num % 100000) : '');
      return num.toString();
    };

    const netSalaryInWords = numberToWordsLocal(netSalary) + ' Rupees Only';

    // Background Box
    doc.setFillColor(245, 247, 250); // Light Gray Background
    doc.rect(14, yPosition, 182, 25, 'F');

    // Line 1: Net Salary Payable
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    doc.text('Net Salary Payable', 20, yPosition + 8);

    doc.setFont('helvetica', 'bold');
    doc.text(netPay, 60, yPosition + 8);

    // Line 2: Net Salary in words
    doc.setFont('helvetica', 'normal');
    doc.text('Net Salary in words', 20, yPosition + 18);

    doc.setFont('helvetica', 'bold');
    // Handle potentially long words string
    const wrappedWords = doc.splitTextToSize(netSalaryInWords, 120);
    doc.text(wrappedWords, 60, yPosition + 18);

    // --- Note ---
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    doc.text('Note: All amounts displayed in this payslip are in INR', 14, yPosition + 35);

    // --- Save PDF ---
    doc.save(`Payroll_${payroll?.payroll_id || 'details'}.pdf`);
  }

  downloadPayrollExcel(): void {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Payroll');

    const payroll = this.selectedPayroll;

    // Fallback for when no payroll is selected
    if (!payroll || payroll.status === 'No Record Found') {
      worksheet.addRow(['No payroll data selected for this filter.']);
      workbook.xlsx.writeBuffer().then((data) => {
        const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = window.URL.createObjectURL(blob);
        // ... (save logic)
      });
      return;
    }

    const earnings = this.filteredSalaryComponents?.earnings || [];
    const deductions = this.filteredSalaryComponents?.deductions || [];

    // Header Info
    worksheet.addRow(['Employee Payslip']);
    worksheet.addRow([]);
    worksheet.addRow(['Employee Name', this.employeeName]);
    worksheet.addRow(['Payroll ID', payroll?.emp_id]);
    worksheet.addRow(['Designation', payroll?.designation]);
    worksheet.addRow(['Pay Date', payroll?.date]);
    worksheet.addRow(['Status', payroll?.status]);
    worksheet.addRow([]);

    // Earnings
    worksheet.addRow(['Earnings']);
    worksheet.addRow(['Component', 'Amount']);
    earnings.forEach((e: any) => {
      const amount = Number(e?.amount || 0);
      worksheet.addRow([e?.component || '-', `Rs. ${amount.toFixed(2)}`]);
    });
    // Add Total Earnings
    worksheet.addRow(['Total Earnings', `Rs. ${this.getFilteredTotalEarnings().toFixed(2)}`]);


    worksheet.addRow([]);

    // Deductions
    worksheet.addRow(['Deductions']);
    worksheet.addRow(['Component', 'Amount']);
    deductions.forEach((d: any) => {
      const amount = Number(d?.amount || 0);
      worksheet.addRow([d?.component || '-', `Rs. ${amount.toFixed(2)}`]);
    });
    // Add Total Deductions
    worksheet.addRow(['Total Deductions', `Rs. ${this.getFilteredTotalDeductions().toFixed(2)}`]);

    worksheet.addRow([]);

    // Summary
    worksheet.addRow(['Summary']);
    worksheet.addRow(['Description', 'Amount']);
    worksheet.addRow(['Gross Pay', `Rs. ${payroll?.total_gross || payroll?.gross || 0}`]); // Use gross
    worksheet.addRow(['Total Earnings', `Rs. ${this.getFilteredTotalEarnings().toFixed(2)}`]);
    worksheet.addRow(['Total Deductions', `Rs. ${this.getFilteredTotalDeductions().toFixed(2)}`]);
    // worksheet.addRow(['Incentives', `Rs. ${this.incentives.toFixed(2)}`]);
    worksheet.addRow(['Net Salary', `Rs. ${payroll?.total_salary}`]);
    worksheet.addRow(['Annual CTC', `Rs. ${this.totalCTC}`]);

    // Save Excel File
    workbook.xlsx.writeBuffer().then((data) => {
      const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `Payroll_${payroll?.payroll_id}.xlsx`;
      anchor.click();
      window.URL.revokeObjectURL(url);
    });
  }
}