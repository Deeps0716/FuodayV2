import { Component, OnInit } from '@angular/core';
import { OverviewService } from '../servicesFiles/overview.service';
import { AuthService } from '../servicesFiles/auth.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { PayrollViewService } from '../servicesFiles/payrollview.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

// Try different import approaches - use only ONE of these approaches

// Approach 1: Try this first
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Approach 2: If above doesn't work, comment out above and try this
// import * as jsPDF from 'jspdf';
// import 'jspdf-autotable';

// Approach 3: If above doesn't work, comment out above and try this
// const jsPDF = require('jspdf').default;
// require('jspdf-autotable');

@Component({
  selector: 'app-overview',
  standalone: false,
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit {
  // This property will now be controlled automatically by the LoadingService
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  payslip: any;
  salaryComponents: {
    Earnings: { [key: string]: number },
    Deductions: { [key: string]: number }
  } | null = null;
  employeeDetails: any;
  onboardingDetails: any;
  userId: number | null = null; // Initialize as null
  overviewMessages: any = {};

  constructor(
    private overviewService: OverviewService,
    private authService: AuthService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService,
    private payrollService: PayrollViewService
  ) { }

  ngOnInit(): void {
    // Subscribe to the loading service to automatically update the isLoading flag
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    this.globalMessageService.messages$.subscribe(messages => {
      this.overviewMessages = messages.overview || {};
    });

    // Get user data and set userId
    const user = this.authService.getUserData();


    if (user && user.id) {
      this.userId = user.id;
    } else {
      console.warn('No user ID found, using default value 1');
      this.userId = 1; // Fallback to default
    }

    // Only proceed if we have a valid userId
    if (this.userId) {
      this.loadOverviewData();
    } else {
      console.error('Cannot load overview data: No valid user ID');
    }
  }

  loadOverviewData(): void {
    if (!this.userId) return;

    // console.log('Loading overview data for user ID:', this.userId);

    this.overviewService.getCurrentOverview(this.userId).subscribe({
      next: (response) => {
        // console.log('API Response:', response); // Debug log
        if (response.status === 'Success') {
          this.payslip = response.data.payslip;
          this.salaryComponents = response.data.salary_components;
          this.employeeDetails = response.data.employee_details;
          this.onboardingDetails = response.data.onboarding_details;

          // console.log('Data loaded successfully:', {
          //   payslip: this.payslip,
          //   employeeDetails: this.employeeDetails,
          //   salaryComponents: this.salaryComponents
          // });
        } else {
          console.error('API returned error status:', response.status);
        }
      },
      error: (error) => {
        console.error('Error loading overview data:', error);
      }
    });
  }

  // Simple test method to check if jsPDF works
  testDownload(): void {
    try {
      // console.log('Testing PDF generation...');
      const pdf = new jsPDF();
      pdf.text('Test PDF - jsPDF is working!', 20, 20);
      pdf.text('Rupee Symbol Test: Rs. 5000', 20, 40);
      pdf.save('test.pdf');
    } catch (error) {
      console.error('Test PDF generation failed:', error);
    }
  }

  // Helper function (no changes here)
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

  async downloadPayslip(): Promise<void> {
    try {
      if (!this.payslip || !this.employeeDetails) {
        console.error('Missing required payslip or employee data');
        this.toastr.error(this.overviewMessages.payslip_data_missing || 'Payslip data is not available. Please ensure it is loaded properly.', 'Error');
        return;
      }

      const doc = new jsPDF();
      const payslipData = this.payslip;
      const employeeData = this.employeeDetails;
      const employeeName = employeeData.name || 'N/A';
      // Prioritize 'logo' over 'brand_logo'
      let logoValue = this.employeeDetails?.admin_user?.logo || this.employeeDetails?.admin_user?.brand_logo;
      let companyLogoUrl = '';



      // --- START: MODIFIED HEADER SECTION ---
      doc.setFontSize(18);
      doc.setTextColor(40, 40, 40);
      doc.setFont('helvetica', 'bold');
      doc.text('PAYSLIP', 14, 15);

      const payPeriod = (payslipData.month || '').toUpperCase();
      if (payPeriod) {
        const payslipTextWidth = doc.getTextWidth('PAYSLIP');
        const xPositionForPeriod = 14 + payslipTextWidth + 2;

        doc.setFontSize(17);
        doc.setTextColor(90, 90, 90);
        doc.setFont('helvetica', 'normal');
        doc.text(` ${payPeriod}`, xPositionForPeriod, 15);
      }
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
          console.error(" Error loading logo:", err);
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
      doc.setFont('helvetica', 'bold'); // Bold for address too

      const maxAddressWidth = 90;
      // Ensure address is uppercase
      const wrappedAddress = doc.splitTextToSize(companyAddress.toUpperCase(), maxAddressWidth);
      doc.text(wrappedAddress, 14, 34);

      // --- Employee Name ---
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text(employeeName.toUpperCase(), 14, 50);

      // Top horizontal line
      doc.setLineWidth(0.5);
      doc.line(14, 52, 200, 52);

      // --- Combined Employee Details Grid ---
      autoTable(doc, {
        startY: 55,
        theme: 'plain',
        styles: {
          cellPadding: { top: 2, right: 2, bottom: 5, left: 2 },
          lineWidth: 0,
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
            `Employee Name\n${employeeName}`,
            `Designation\n${employeeData.designation || 'N/A'}`,
            `Date of Joining\n${employeeData.date_of_joining || 'N/A'}`
          ],
          [
            `Pay Period\n${(payslipData.month || 'N/A').toUpperCase()}`,
            `Pay Date\n${payslipData.date || 'N/A'}`,
            `PF A/C No.\n${this.onboardingDetails?.pf_account_no || 'N/A'}`,
            `UAN\n${this.onboardingDetails?.uan || 'N/A'}`
          ],
          [
            `Paid Days\n${payslipData.total_paid_days || '0'}`,
            `LOP Days\n${payslipData.lop || '0'}`,
            '',
            ''
          ]
        ],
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

            if (data.cell.text && data.cell.text[0].includes('\n')) {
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
        }
      });

      // Divider line
      doc.setLineWidth(0.5);
      let y = (doc as any).lastAutoTable.finalY + 2;
      doc.line(14, y, 200, y);
      y += 10;

      // --- Earnings & Deductions Side by Side ---
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 0, 0);
      doc.text('Earnings', 14, y);
      doc.text('Deductions', 115, y);

      const totalEarnings = Number(payslipData.gross) || 0;
      const totalDeductions = Number(payslipData.total_deductions) || 0;

      // Earnings Table
      autoTable(doc, {
        startY: y + 5,
        margin: { left: 14 },
        tableWidth: 90,
        theme: 'plain',
        head: [['Component', 'Amount']],
        headStyles: { textColor: [160, 160, 160], halign: 'left' },
        styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
        columnStyles: {
          0: { cellWidth: 55, halign: 'left' },
          1: { cellWidth: 35, halign: 'right' },
        },
        body: [
          ...Object.entries(this.salaryComponents?.Earnings || {}).map(([component, amount]) => [
            component,
            `Rs. ${Number(amount).toFixed(2)}`,
          ]),
          [
            { content: 'Total Earnings (A)', styles: { fontStyle: 'bold' } },
            { content: `Rs. ${totalEarnings.toFixed(2)}`, styles: { fontStyle: 'bold' } },
          ],
        ],
      });

      const earningsTableFinalY = (doc as any).lastAutoTable.finalY;

      // Deductions Table
      autoTable(doc, {
        startY: y + 5,
        margin: { left: 115 },
        tableWidth: 90,
        theme: 'plain',
        head: [['Component', 'Amount']],
        headStyles: { textColor: [160, 160, 160], halign: 'left' },
        styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
        columnStyles: {
          0: { cellWidth: 55, halign: 'left' },
          1: { cellWidth: 35, halign: 'right' },
        },
        body: [
          ...Object.entries(this.salaryComponents?.Deductions || {}).map(([component, amount]) => [
            component,
            `Rs. ${Number(amount).toFixed(2)}`,
          ]),
          [
            { content: 'Total Deductions (B)', styles: { fontStyle: 'bold' } },
            { content: `Rs. ${totalDeductions.toFixed(2)}`, styles: { fontStyle: 'bold' } },
          ],
        ],
      });

      const deductionsTableFinalY = (doc as any).lastAutoTable.finalY;
      const tallerTableY = Math.max(earningsTableFinalY, deductionsTableFinalY);

      // Vertical divider
      doc.setLineWidth(0.5);
      doc.line(110, y - 2, 110, tallerTableY);
      y = tallerTableY + 24;

      // --- Summary Section ---
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('SUMMARY', 14, y);

      doc.setLineWidth(0.5);
      doc.line(14, y + 2, 200, y + 2);

      autoTable(doc, {
        startY: y + 5,
        theme: 'plain',
        head: [['Total Earnings', 'Total Deductions', 'Net Payable']],
        headStyles: { textColor: [160, 160, 160], halign: 'left' },
        styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
        columnStyles: {
          0: { cellWidth: 62, halign: 'left' },
          1: { cellWidth: 62, halign: 'left' },
          2: { cellWidth: 62, halign: 'left' },
        },
        body: [],
      });

      autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY,
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 2, lineWidth: 0, textColor: [0, 0, 0], fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 62, halign: 'left' },
          1: { cellWidth: 62, halign: 'left' },
          2: { cellWidth: 62, halign: 'left' },
        },
        body: [[
          `Rs. ${totalEarnings.toFixed(2)}`,
          `Rs. ${totalDeductions.toFixed(2)}`,
          `Rs. ${Number(payslipData.total_salary).toFixed(2)}`,
        ]],
      });

      // --- Net Pay Section with Background ---
      let yPosition = (doc as any).lastAutoTable.finalY + 10;

      // Formatting helper
      const formatCurrency = (amount: any): string => {
        const num = Number(amount) || 0;
        return `Rs. ${num.toFixed(2)}`;
      };
      const netPay = formatCurrency(payslipData.total_salary);
      const netSalaryInWords = payslipData.total_salary_word || 'N/A';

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
      yPosition += 35; // Move below the box
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(120, 120, 120);
      doc.text('Note: All amounts displayed in this payslip are in INR', 14, yPosition);

      // --- Save PDF ---
      const fileName = `Payslip_${employeeName.replace(/\s+/g, '_')}_${payslipData.month?.replace(/\s+/g, '_')}.pdf`;
      doc.save(fileName);

    } catch (error) {
      console.error('Error generating PDF:', error);
      this.toastr.error(this.overviewMessages.pdf_generation_failed || 'Failed to generate PDF. Please check the console for details.', 'Error');
    }
  }

}
