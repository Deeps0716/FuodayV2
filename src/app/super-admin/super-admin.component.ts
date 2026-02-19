import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AdminUserService } from '../servicesFiles/admin-user.service';
import { Router } from '@angular/router';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-super-admin',
  standalone: false,
  templateUrl: './super-admin.component.html',
  styleUrl: './super-admin.component.scss'
})
export class SuperAdminComponent implements OnInit {
  createAdminForm: FormGroup;
  activeTab: string = 'create';
  selectedFile: File | null = null;
  selectedBrandLogoFile: File | null = null;
  message: string = '';
  isSuccess: boolean = false;
  isLoading: boolean = false;

  // Data for table
  adminUsers: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  // Delete Popup
  showDeletePopup: boolean = false;
  adminToDeleteId: number | null = null;

  showPassword: boolean = false;

  // Track existing limits for edit mode (Top-up logic)
  existingHrmsLimit = 0;
  existingAtsLimit = 0;
  existingInstallationFee = 0; // Track historically paid fee

  // Invoice Management
  invoices: any[] = [];
  showInvoiceListModal = false;
  showInvoiceDetailModal = false;
  selectedAdminNameForInvoice = '';
  currentInvoice: any = null;

  // Pagination
  currentPage: number = 1;
  itemsPerPage: number = 5;

  get paginatedUsers() {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    return this.adminUsers.slice(startIndex, startIndex + this.itemsPerPage);
  }

  get totalPages() {
    return Math.ceil(this.adminUsers.length / this.itemsPerPage);
  }

  // Calculation Getters
  get totalUsers(): number {
    const hrms = this.createAdminForm.get('hrms_limit')?.value || 0;
    const ats = this.createAdminForm.get('ats_limit')?.value || 0;
    return Number(hrms) + Number(ats);
  }

  get baseAmount(): number {
    const price = this.createAdminForm.get('price_per_user')?.value || 0;
    const durationVal = this.createAdminForm.get('plan_duration_value')?.value || 0;
    const durationType = this.createAdminForm.get('plan_duration_type')?.value || 'Months';

    let multiplier = 1;
    if (durationType === 'Years') {
      multiplier = 12;
    } else if (durationType === 'Days') {
      multiplier = 1 / 30;
    }
    const userCost = this.totalUsers * Number(price) * Number(durationVal) * multiplier;
    // Add Installation Fee
    // In Edit mode, we calculate the delta (New Input - Historically Paid)
    // If user enters 1000 and Paid 1000 -> Charge 0.
    // If user enters 1000 and Paid 0 -> Charge 1000.
    // If user enters 0 and Paid 1000 -> Charge 0.
    const formFee = this.createAdminForm.get('one_time_installation_fee')?.value || 0;
    const feeToCharge = this.isEditMode
      ? Math.max(0, Number(formFee) - Number(this.existingInstallationFee))
      : Number(formFee);

    return userCost + feeToCharge;
  }

  get gstAmount(): number {
    return this.baseAmount * 0.18;
  }

  get totalPlanAmount(): number {
    return this.baseAmount + this.gstAmount;
  }

  get pagesArray() {
    // simple array for *ngFor page numbers
    return Array(this.totalPages).fill(0).map((x, i) => i + 1);
  }

  changePage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  constructor(
    private fb: FormBuilder,
    private adminUserService: AdminUserService,
    public router: Router
  ) {
    this.createAdminForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(255)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      phone: ['', [Validators.required, Validators.maxLength(20)]],
      password: ['', [Validators.minLength(8)]],
      company_name: ['', [Validators.required, Validators.maxLength(255)]],
      address: ['', [Validators.required, Validators.maxLength(500)]],
      support_by: ['', [Validators.required, Validators.maxLength(255)]],

      // New Pricing & Limit Fields
      hrms_limit: [0, [Validators.required, Validators.min(0)]],
      ats_limit: [0, [Validators.required, Validators.min(0)]],
      allowed_users: [0], // Will be calculated automatically
      plan_duration_value: [1, [Validators.required, Validators.min(1)]],
      plan_duration_type: ['Months', Validators.required],
      price_per_user: [0, [Validators.required, Validators.min(0)]],
      one_time_installation_fee: [0, [Validators.required, Validators.min(0)]], // Added

      logo: [null],
      brand_logo: [null]
    });
  }

  ngOnInit() {
    this.getAllAdminUsers();

    // Adjust password validator dynamically
    this.createAdminForm.get('password')?.addValidators(Validators.required);
  }

  getAllAdminUsers() {
    // We send 'action' = 'read'
    this.adminUserService.createAdminUser({ action: 'read' } as any).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.adminUsers = res.data;
        }
      },
      error: (err) => {
        console.error('Error fetching admins', err);
        this.message = 'Error fetching data: ' + (err.error?.message || err.statusText || 'Unknown error');
        this.isSuccess = false;
        this.isLoading = false;
      }
    });
  }

  onFileSelected(event: any) {
    if (event.target.files && event.target.files.length > 0) {
      const file = event.target.files[0];
      this.selectedFile = file;
      this.createAdminForm.patchValue({
        logo: file
      });
      if (file.size > 2 * 1024 * 1024) {
        this.createAdminForm.get('logo')?.setErrors({ 'maxSize': true });
      }
    }
  }

  onBrandLogoSelected(event: any) {
    if (event.target.files && event.target.files.length > 0) {
      const file = event.target.files[0];
      this.selectedBrandLogoFile = file;
      this.createAdminForm.patchValue({
        brand_logo: file
      });
      if (file.size > 2 * 1024 * 1024) {
        this.createAdminForm.get('brand_logo')?.setErrors({ 'maxSize': true });
      }
    }
  }

  onEdit(user: any) {
    this.isEditMode = true;
    this.activeTab = 'create';
    this.editingId = user.id;

    this.createAdminForm.patchValue({
      name: user.name,
      email: user.email,
      phone: user.phone,
      password: '', // Don't fill password
      company_name: user.company_name,
      allowed_users: user.allowed_users,
      address: user.address,
      support_by: user.support_by,
      // For Edit (Top-Up), set inputs to 0. User enters ADDITIONAL users.
      hrms_limit: 0,
      ats_limit: 0,
      plan_duration_value: 1, // Default reset or keep user preference? Let's reset to allow new plan selection
      plan_duration_type: 'Months',
      price_per_user: user.price_per_user || 0,
      one_time_installation_fee: user.one_time_installation_fee || 0
    });

    // Store existing limits
    this.existingHrmsLimit = user.hrms_limit || 0;
    this.existingAtsLimit = user.ats_limit || 0;
    this.existingInstallationFee = user.one_time_installation_fee || 0;

    // Password is optional for edit
    this.createAdminForm.get('password')?.removeValidators(Validators.required);
    this.createAdminForm.get('password')?.updateValueAndValidity();

    // Logo is optional
    this.createAdminForm.get('logo')?.removeValidators(Validators.required);
    this.createAdminForm.get('logo')?.updateValueAndValidity();

    // Brand Logo is optional
    this.createAdminForm.get('brand_logo')?.removeValidators(Validators.required);
    this.createAdminForm.get('brand_logo')?.updateValueAndValidity();

    // Scroll to top or form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onDelete(id: number) {
    this.adminToDeleteId = id;
    this.showDeletePopup = true;
  }

  confirmDelete() {
    if (this.adminToDeleteId === null) return;

    const payload = new FormData();
    payload.append('action', 'delete');
    payload.append('id', String(this.adminToDeleteId));

    this.adminUserService.createAdminUser(payload).subscribe({
      next: (res) => {
        this.message = 'Deleted successfully';
        this.isSuccess = true;
        this.getAllAdminUsers();
        setTimeout(() => this.message = '', 3000);
        this.cancelDelete();
      },
      error: (err) => {
        this.message = 'Delete failed';
        this.isSuccess = false;
        this.cancelDelete();
      }
    });
  }

  cancelDelete() {
    this.showDeletePopup = false;
    this.adminToDeleteId = null;
  }

  onCancelEdit() {
    this.isEditMode = false;
    this.editingId = null;
    this.createAdminForm.reset();
    this.createAdminForm.get('password')?.addValidators(Validators.required);
    this.createAdminForm.get('password')?.updateValueAndValidity();
    this.selectedFile = null;
    this.selectedBrandLogoFile = null;
  }

  onLogout() {
    // Just a simple navigation to login, and maybe clear local storage if any
    // Assuming stateless or handled by backend specific route
    this.adminUserService.superAdminLogout().subscribe({
      next: () => {
        localStorage.removeItem('superAdminLoggedIn');
        this.router.navigate(['/super-admin-login']);
      },
      error: () => {
        // force logout anyway
        localStorage.removeItem('superAdminLoggedIn');
        this.router.navigate(['/super-admin-login']);
      }
    });
  }

  // --- Invoice Management Methods ---

  viewInvoices(admin: any) {
    this.selectedAdminNameForInvoice = admin.name;
    this.isLoading = true;
    this.adminUserService.createAdminUser({ action: 'get_invoices', id: admin.id } as any).subscribe({
      next: (res: any) => {
        this.isLoading = false;
        if (res.status === 'Success') {
          this.invoices = res.data;
          this.showInvoiceListModal = true;
        } else {
          this.message = 'Failed to fetch invoices';
          this.isSuccess = false;
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error(err);
      }
    });
  }

  openInvoiceDetail(invoice: any) {
    this.currentInvoice = invoice;
    this.showInvoiceDetailModal = true;
  }

  closeInvoiceModals() {
    this.showInvoiceListModal = false;
    this.showInvoiceDetailModal = false;
    this.currentInvoice = null;
  }

  calculateInvoiceDetails(inv: any) {
    if (!inv) return null;

    const getMultiplier = (type: string) => {
      if (type === 'Years') return 12;
      if (type === 'Days') return 0.033;
      return 1;
    };
    const multiplier = getMultiplier(inv.duration_type);
    const durationVal = parseFloat(inv.duration_value) || 0;

    let planBase = 0;
    if (inv.hrms_qty > 0) planBase += inv.hrms_qty * (parseFloat(inv.hrms_price) || 0) * multiplier * durationVal;
    if (inv.ats_qty > 0) planBase += inv.ats_qty * (parseFloat(inv.ats_price) || 0) * multiplier * durationVal;
    if (inv.one_time_installation_fee > 0) planBase += Number(inv.one_time_installation_fee);

    const planGst = planBase * 0.18;
    const planTotal = planBase + planGst;

    const addonBase = Number(inv.addon_total_amount) || 0;
    const addonGst = addonBase * 0.18;
    const addonTotal = addonBase + addonGst;

    return {
      planBase,
      planGst,
      planTotal,
      addonBase,
      addonGst,
      addonTotal
    };
  }

  async downloadInvoice() {
    const inv = this.currentInvoice;
    if (!inv) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;

    // --- Helper: Load Image with Timeout ---
    const loadImage = (url: string): Promise<string> => {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.src = url;

        let resolved = false;
        const onComplete = (data: string) => {
          if (!resolved) {
            resolved = true;
            resolve(data);
          }
        };

        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            onComplete(canvas.toDataURL('image/png'));
          } else {
            onComplete('');
          }
        };
        img.onerror = () => onComplete('');
        setTimeout(() => onComplete(''), 2000);
      });
    };

    // --- Header (Logo + Title) ---
    // --- Header (Logo + Title) ---
    // Use local asset for PDF to avoid CORS and match other components
    const logoUrl = 'assets/images/invoice_logo.png';
    const logoData = await loadImage(logoUrl);

    if (logoData) {
      try {
        doc.addImage(logoData, 'PNG', 14, 10, 40, 30);
      } catch (e) {
        console.warn('Logo error', e);
      }
    }

    doc.setFontSize(22);
    doc.setTextColor(44, 62, 80);
    doc.text('INVOICE', pageWidth - 14, 25, { align: 'right' });

    // --- Invoice Info (Top Right) ---
    const formatDate = (dateStr: string) => {
      if (!dateStr) return '';
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`# ${inv.invoice_number || ''}`, pageWidth - 14, 35, { align: 'right' });
    doc.text(`Issued: ${formatDate(inv.issued_date)}`, pageWidth - 14, 40, { align: 'right' });
    doc.text(`Due: ${formatDate(inv.due_date)}`, pageWidth - 14, 45, { align: 'right' });

    // --- From ---
    let yFrom = 50;
    doc.setFontSize(11);
    doc.setTextColor(50);
    doc.text('From:', 14, yFrom);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0);
    doc.text('Fuoday Solutions Pvt Ltd', 14, yFrom + 7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80);
    doc.text('123 Tech Park, Innovation Street', 14, yFrom + 12);
    doc.text('Chennai, India 600001', 14, yFrom + 17);
    doc.text('contact@fuoday.com', 14, yFrom + 22);

    // --- To --- (Right Side)
    const toX = pageWidth / 2 + 10;
    let yTo = 50;

    doc.setFontSize(11);
    doc.setTextColor(50);
    doc.text('To:', toX, yTo);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0);

    const companyName = inv.admin_user?.company_name || 'Client Company';
    const adminName = inv.admin_user?.name || '';
    const address = inv.admin_user?.address || '';
    const email = inv.admin_user?.email || '';

    doc.text(companyName, toX, yTo + 7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80);

    yTo += 12;
    if (adminName) { doc.text(adminName, toX, yTo); yTo += 5; }
    if (address) { doc.text(address, toX, yTo); yTo += 5; }
    if (email) { doc.text(email, toX, yTo); yTo += 5; }

    const yPos = Math.max(yFrom + 25, yTo + 5);

    // --- Table ---
    const formatCurrency = (val: any) => 'Rs. ' + (parseFloat(val) || 0).toFixed(2);
    const getMultiplier = (type: string) => {
      if (type === 'Years') return 12;
      if (type === 'Days') return 0.033;
      return 1;
    };
    const multiplier = getMultiplier(inv.duration_type);
    const durationVal = parseFloat(inv.duration_value) || 0;

    const body: any[] = [];

    // --- Calculate Item Totals for Separation ---
    let planBase = 0;

    // HRMS
    if (Number(inv.hrms_qty) > 0) {
      const rowTotal = Number(inv.hrms_qty) * Number(inv.hrms_price) * multiplier * durationVal;
      planBase += rowTotal;
      body.push([
        `HRMS Plan (Duration: ${durationVal} ${inv.duration_type})`,
        inv.hrms_qty,
        formatCurrency(inv.hrms_price),
        formatCurrency(rowTotal)
      ]);
    }

    // ATS
    if (Number(inv.ats_qty) > 0) {
      const rowTotal = Number(inv.ats_qty) * Number(inv.ats_price) * multiplier * durationVal;
      planBase += rowTotal;
      body.push([
        `ATS Plan (Duration: ${durationVal} ${inv.duration_type})`,
        inv.ats_qty,
        formatCurrency(inv.ats_price),
        formatCurrency(rowTotal)
      ]);
    }

    // Installation
    if (Number(inv.one_time_installation_fee) > 0) {
      planBase += Number(inv.one_time_installation_fee);
      body.push([
        'One Time Installation Fee',
        '1',
        formatCurrency(inv.one_time_installation_fee),
        formatCurrency(inv.one_time_installation_fee)
      ]);
    }

    // -- Plan Totals Row (Only if plan items exist) --
    if (planBase > 0) {
      const planGst = planBase * 0.18;
      const planTotal = planBase + planGst;

      body.push([
        { content: 'Plan Subtotal:', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [245, 245, 245] } },
        { content: formatCurrency(planBase), styles: { fontStyle: 'bold', halign: 'right', fillColor: [245, 245, 245] } }
      ]);
      body.push([
        { content: 'Plan GST (18%):', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [245, 245, 245] } },
        { content: formatCurrency(planGst), styles: { fontStyle: 'bold', halign: 'right', fillColor: [245, 245, 245] } }
      ]);
      body.push([
        { content: 'Plan Total:', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [245, 245, 245] } },
        { content: formatCurrency(planTotal), styles: { fontStyle: 'bold', halign: 'right', fillColor: [245, 245, 245] } }
      ]);
    }

    // --- Addons Section ---
    let addonBase = 0;
    if (Number(inv.addon_total_amount) > 0) {
      addonBase = Number(inv.addon_total_amount);

      // Spacer Row
      body.push([{ content: '', colSpan: 4, styles: { cellPadding: 2, fillColor: [255, 255, 255] } }]);

      // Addon Items
      body.push([
        `Addon Charges (HRMS: ${inv.addon_hrms_qty || 0}, ATS: ${inv.addon_ats_qty || 0})`,
        '1',
        formatCurrency(addonBase),
        formatCurrency(addonBase)
      ]);

      const addonGst = addonBase * 0.18;
      const addonTotal = addonBase + addonGst;

      body.push([
        { content: 'Addon Subtotal:', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [240, 248, 255] } },
        { content: formatCurrency(addonBase), styles: { fontStyle: 'bold', halign: 'right', fillColor: [240, 248, 255] } }
      ]);
      body.push([
        { content: 'Addon GST (18%):', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [240, 248, 255] } },
        { content: formatCurrency(addonGst), styles: { fontStyle: 'bold', halign: 'right', fillColor: [240, 248, 255] } }
      ]);
      body.push([
        { content: 'Addon Total:', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [240, 248, 255] } },
        { content: formatCurrency(addonTotal), styles: { fontStyle: 'bold', halign: 'right', fillColor: [240, 248, 255] } }
      ]);
    }

    // --- Grand Totals ---
    // Spacer
    body.push([{ content: '', colSpan: 4, styles: { cellPadding: 2, fillColor: [255, 255, 255] } }]);

    body.push([
      { content: 'Grand Total (Plan + Addon):', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fontSize: 11, textColor: [46, 125, 50] } },
      { content: formatCurrency(inv.grand_total), styles: { fontStyle: 'bold', halign: 'right', fontSize: 11, textColor: [46, 125, 50] } }
    ]);

    autoTable(doc, {
      startY: yPos + 10,
      head: [['Description', 'Qty', 'Price', 'Total']],
      body: body,
      theme: 'grid',
      headStyles: { fillColor: [63, 81, 181], textColor: 255 },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { halign: 'center', cellWidth: 20 },
        2: { halign: 'right', cellWidth: 35 },
        3: { halign: 'right', cellWidth: 35 }
      }
    });

    // --- Footer ---
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(150);
    doc.text('This is a computer-generated invoice.', pageWidth / 2, 280, { align: 'center' });

    doc.save(`Invoice_${inv.invoice_number}.pdf`);
  }

  // Addon State
  showAddonModal: boolean = false;
  addonHrms: number = 0;
  addonAts: number = 0;
  addonPrice: number = 0;
  selectedAdminForAddon: any = null;

  onAddon(user: any) {
    this.selectedAdminForAddon = user;
    this.addonHrms = 0;
    this.addonAts = 0;
    this.addonPrice = user.price_per_user || 0; // Default to existing price if available
    this.showAddonModal = true;
  }

  closeAddonModal() {
    this.showAddonModal = false;
    this.selectedAdminForAddon = null;
    this.addonHrms = 0;
    this.addonAts = 0;
    this.addonPrice = 0;
  }

  submitAddon() {
    if (!this.selectedAdminForAddon) return;

    this.isLoading = true;
    const user = this.selectedAdminForAddon;

    // Calculate New Limits
    const newHrmsLimit = Number(user.hrms_limit) + Number(this.addonHrms);
    const newAtsLimit = Number(user.ats_limit) + Number(this.addonAts);
    const totalAllowed = newHrmsLimit + newAtsLimit;

    // Calculate Amount
    const totalExtraUsers = this.addonHrms + this.addonAts;
    const baseAmount = totalExtraUsers * this.addonPrice;
    const gst = baseAmount * 0.18;
    const grandTotal = baseAmount + gst;

    const formData = new FormData();
    formData.append('action', 'update');
    formData.append('id', String(user.id));

    // Required fields that shouldn't change but validation requires them
    formData.append('name', user.name);
    formData.append('email', user.email);
    formData.append('phone', user.phone);
    formData.append('company_name', user.company_name);
    formData.append('address', user.address);
    formData.append('support_by', user.support_by);

    // Updated Limits
    formData.append('hrms_limit', String(newHrmsLimit));
    formData.append('ats_limit', String(newAtsLimit));
    formData.append('allowed_users', String(totalAllowed));

    // Invoice Details - DELTA only
    formData.append('invoice_hrms_qty', String(this.addonHrms));
    formData.append('invoice_ats_qty', String(this.addonAts));
    formData.append('price_per_user', String(this.addonPrice));

    // Important: Duration 0 signals "Addon" / No Date Extension
    formData.append('plan_duration_value', '0');
    formData.append('plan_duration_type', user.plan_duration_type || 'Months'); // Keep existing type or default

    formData.append('total_plan_amount', String(grandTotal));
    formData.append('one_time_installation_fee', '0'); // No installation fee for addon usually

    this.adminUserService.createAdminUser(formData).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.message = 'Addon processed successfully';
        this.isSuccess = true;
        this.closeAddonModal();
        this.getAllAdminUsers();
        setTimeout(() => this.message = '', 3000);
      },
      error: (err) => {
        this.isLoading = false;
        this.message = err.error?.message || 'Failed to process addon';
        this.isSuccess = false;
        console.error(err);
      }
    });

  }

  onSubmit() {
    // If edit mode, password is optional, but if creating it is required.
    // Validators are adjusted in onEdit/onCancelEdit

    if (this.createAdminForm.valid) {
      this.isLoading = true;
      this.message = '';

      const formData = new FormData();
      formData.append('action', this.isEditMode ? 'update' : 'create');
      if (this.isEditMode && this.editingId) {
        formData.append('id', String(this.editingId));
      }

      formData.append('name', this.createAdminForm.get('name')?.value);
      formData.append('email', this.createAdminForm.get('email')?.value);
      formData.append('phone', this.createAdminForm.get('phone')?.value);

      // Only append password if it has value
      const pass = this.createAdminForm.get('password')?.value;
      if (pass) {
        formData.append('password', pass);
      }

      formData.append('company_name', this.createAdminForm.get('company_name')?.value);


      // Handle Limits & Logic for Edit vs Create
      let finalHrmsLimit = this.createAdminForm.get('hrms_limit')?.value || 0;
      let finalAtsLimit = this.createAdminForm.get('ats_limit')?.value || 0;
      let invoiceHrmsQty = finalHrmsLimit; // Qty for invoice is what is entered (new users)
      let invoiceAtsQty = finalAtsLimit;   // Qty for invoice is what is entered (new users)

      if (this.isEditMode) {
        // In Edit Mode, input is "Additional". New Total = Existing + Input
        // Wait, per user request, Edit Mode is now strictly "New Plan" / "Renew".
        // SO if they enter "0", it means they don't want to add users, just renew.
        // But if they enter users here, they expect them to be added for the NEW PLAN duration.
        // So logic remains: Final = Existing + Input.
        finalHrmsLimit = Number(this.existingHrmsLimit) + Number(finalHrmsLimit);
        finalAtsLimit = Number(this.existingAtsLimit) + Number(finalAtsLimit);
        // Invoice Qty remains the Input (delta), which is what we want to bill for.
      }

      // Auto-calculate allowed_users (sum of HRMS + ATS) -> Total Limit
      const calculatedAllowedUsers = Number(finalHrmsLimit) + Number(finalAtsLimit);
      formData.append('allowed_users', String(calculatedAllowedUsers));

      formData.append('address', this.createAdminForm.get('address')?.value);
      formData.append('support_by', this.createAdminForm.get('support_by')?.value);

      formData.append('hrms_limit', String(finalHrmsLimit)); // Send NEW TOTAL to DB
      formData.append('ats_limit', String(finalAtsLimit));   // Send NEW TOTAL to DB

      // Send explicit Invoice Quantities (The Delta)
      formData.append('invoice_hrms_qty', String(invoiceHrmsQty));
      formData.append('invoice_ats_qty', String(invoiceAtsQty));

      formData.append('plan_duration_value', this.createAdminForm.get('plan_duration_value')?.value);
      formData.append('plan_duration_type', this.createAdminForm.get('plan_duration_type')?.value);
      formData.append('price_per_user', this.createAdminForm.get('price_per_user')?.value);

      // Calculate Total Amount based on INPUTS (Delta) - totalPlanAmount getter uses form values, so it is correct for delta invoice.
      formData.append('total_plan_amount', String(this.totalPlanAmount));

      // Add one_time_installation_fee logic
      // Send the CALCULATED charge fee (The Delta), not just the form value.
      // E.g. If Input is 1000, Paid is 1000 -> Send 0.
      const formFee = this.createAdminForm.get('one_time_installation_fee')?.value || 0;
      const feeToCharge = this.isEditMode
        ? Math.max(0, Number(formFee) - Number(this.existingInstallationFee))
        : Number(formFee);

      formData.append('one_time_installation_fee', String(feeToCharge));

      if (this.selectedFile) {
        formData.append('logo', this.selectedFile);
      }

      if (this.selectedBrandLogoFile) {
        formData.append('brand_logo', this.selectedBrandLogoFile);
      }

      this.adminUserService.createAdminUser(formData).subscribe({
        next: (response) => {
          this.isLoading = false;
          this.isSuccess = true;
          this.message = response.message || (this.isEditMode ? 'Updated successfully' : 'Created successfully');
          this.createAdminForm.reset();
          this.selectedFile = null;
          this.selectedBrandLogoFile = null;
          this.isEditMode = false;
          this.editingId = null;
          this.getAllAdminUsers();

          this.createAdminForm.get('password')?.addValidators(Validators.required);
          this.createAdminForm.get('password')?.updateValueAndValidity();
          setTimeout(() => this.message = '', 3000);
        },
        error: (error) => {
          this.isLoading = false;
          this.isSuccess = false;
          this.message = error.error?.message || 'An error occurred.';
          console.error(error);
        }
      });
    } else {
      this.createAdminForm.markAllAsTouched();
    }
  }
}
