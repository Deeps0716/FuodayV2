import { __values } from 'tslib';
import { Component, OnInit } from '@angular/core';
import { AdminUserService } from '../../servicesFiles/admin-user.service';
import Highcharts from 'highcharts';
import HighchartsMore from 'highcharts/highcharts-more';
import HighchartsSolidGauge from 'highcharts/modules/solid-gauge';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

try {
    if (typeof HighchartsMore === 'function') {
        (HighchartsMore as any)(Highcharts);
    } else if ((HighchartsMore as any)?.default) {
        (HighchartsMore as any).default(Highcharts);
    }

    if (typeof HighchartsSolidGauge === 'function') {
        (HighchartsSolidGauge as any)(Highcharts);
    } else if ((HighchartsSolidGauge as any)?.default) {
        (HighchartsSolidGauge as any).default(Highcharts);
    }
} catch (error) {
    console.error('Highcharts module initialization error:', error);
}

@Component({
    standalone: false,
    selector: 'app-admin-subscription-dashboard',
    templateUrl: './admin-subscription-dashboard.component.html',
    styleUrls: ['./admin-subscription-dashboard.component.scss']
})
export class AdminSubscriptionDashboardComponent implements OnInit {
    Highcharts: typeof Highcharts = Highcharts;
    chartOptions: any = {};


    invoices: any[] = [];
    adminData: any = null;
    isLoading: boolean = false;

    // Invoice Modal State
    showInvoiceDetailModal: boolean = false;
    currentInvoice: any = null;

    constructor(private adminUserService: AdminUserService) { }

    ngOnInit(): void {
        console.log('AdminSubscriptionDashboardComponent initialized');
        const data = localStorage.getItem('adminData');
        console.log('Admin Data from localStorage:', data);
        if (data) {
            this.adminData = JSON.parse(data);
            this.getInvoices();
        } else {
            console.warn('No adminData found in localStorage');
        }
    }

    today: Date = new Date();

    getInvoices() {
        this.isLoading = true;
        const formData = new FormData();
        formData.append('action', 'get_invoices');
        formData.append('id', String(this.adminData.id));
        console.log('Fetching invoices for admin ID:', this.adminData.id);

        this.adminUserService.createAdminUser(formData).subscribe({
            next: (res: any) => {
                this.isLoading = false;
                if (res.status === 'Success') {
                    // Process invoices to determine status and start dates
                    this.invoices = res.data.map((inv: any) => {
                        const dueDate = new Date(inv.due_date);
                        let durationMsg = 1;
                        // Use Issued Date as Start Date
                        const startDate = new Date(inv.issued_date);

                        // Calculate duration message (approximate days)
                        const val = parseInt(inv.duration_value);
                        if (inv.duration_type === 'Years') {
                            durationMsg = val * 365;
                        } else if (inv.duration_type === 'Days') {
                            durationMsg = val;
                        } else {
                            // Months
                            durationMsg = val * 30;
                        }

                        // Determine Status
                        let status = 'Expired';
                        const now = new Date();

                        // Simple Comparison
                        if (now >= startDate && now <= dueDate) {
                            status = 'Active';
                        } else if (now < startDate) {
                            status = 'Upcoming';
                        } else {
                            status = 'Expired';
                        }

                        // Handle "Same Day" as Active if it shows Upcoming
                        const isToday = now.getDate() === startDate.getDate() &&
                            now.getMonth() === startDate.getMonth() &&
                            now.getFullYear() === startDate.getFullYear();

                        if (isToday && status === 'Upcoming') {
                            status = 'Active';
                        }

                        return {
                            ...inv,
                            calculated_start_date: startDate,
                            plan_status: status,
                            total_days_duration: durationMsg
                        };
                    });

                    this.updateChart();
                }
            },
            error: (err) => {
                this.isLoading = false;
                console.error('Error fetching invoices', err);
            }
        });
    }

    updateChart() {
        if (this.invoices.length === 0) return;

        // Find Active Invoice
        let targetInvoice = this.invoices.find(inv => inv.plan_status === 'Active');

        // If no active invoice, maybe show the next upcoming one?
        if (!targetInvoice) {
            // Find first upcoming
            targetInvoice = this.invoices.filter(inv => inv.plan_status === 'Upcoming')
                .sort((a, b) => a.calculated_start_date - b.calculated_start_date)[0];
        }

        // If still nothing, show latest expired
        if (!targetInvoice) {
            targetInvoice = this.invoices[0]; // Fallback to first in list (usually latest created)
        }

        // Prepare Data for Chart
        const startDate = targetInvoice.calculated_start_date;
        const dueDate = new Date(targetInvoice.due_date);
        const today = new Date();

        const totalDurationMs = dueDate.getTime() - startDate.getTime();
        const totalDays = Math.ceil(totalDurationMs / (1000 * 3600 * 24));

        let elapsedMs = today.getTime() - startDate.getTime();
        // If Upcoming, elapsed is 0 (or negative, clamp to 0)
        if (targetInvoice.plan_status === 'Upcoming') elapsedMs = 0;
        // If Expired, elapsed is max
        if (targetInvoice.plan_status === 'Expired') elapsedMs = totalDurationMs;

        let daysElapsed = Math.ceil(elapsedMs / (1000 * 3600 * 24));
        // Clamp
        if (daysElapsed < 0) daysElapsed = 0;
        if (daysElapsed > totalDays) daysElapsed = totalDays;

        let daysRemaining = totalDays - daysElapsed;
        if (daysRemaining < 0) daysRemaining = 0;

        // Chart Configuration
        this.chartOptions = {
            chart: {
                type: 'solidgauge',
                height: '300px'
            },
            title: {
                text: targetInvoice.plan_status === 'Upcoming' ? 'Plan Starts Soon' : '',
                y: 100,
                style: { fontSize: '16px', color: '#666' }
            },
            pane: {
                center: ['50%', '85%'],
                size: '140%',
                startAngle: -90,
                endAngle: 90,
                background: {
                    backgroundColor: '#fafafa',
                    borderColor: '#ccc',
                    borderRadius: 5,
                    innerRadius: '60%',
                    outerRadius: '100%',
                    shape: 'arc'
                }
            },
            exporting: { enabled: false },
            tooltip: { enabled: false },
            yAxis: {
                min: 0,
                max: totalDays,
                stops: [
                    [0.1, '#DF5353'], // Red
                    [0.5, '#DDDF0D'], // Yellow
                    [0.9, '#55BF3B']  // Green
                ],
                lineWidth: 0,
                tickWidth: 0,
                minorTickInterval: null,
                tickAmount: 2,
                tickPositions: [0, totalDays],
                title: { y: -70 },
                endOnTick: false,
                startOnTick: false,
                labels: { y: 16 }
            },
            plotOptions: {
                solidgauge: {
                    borderRadius: 3,
                    dataLabels: {
                        y: 5,
                        borderWidth: 0,
                        useHTML: true
                    }
                }
            },
            credits: { enabled: false },
            series: [{
                name: 'Days Remaining',
                data: [daysRemaining],
                dataLabels: {
                    format:
                        '<div style="text-align:center">' +
                        '<span style="font-size:25px; color:black;">{y}</span><br/>' +
                        '<span style="font-size:12px;opacity:0.4; color:black;">Days Left</span><br/>' +
                        '<span style="font-size:14px;color:#666;">' + daysElapsed + ' Days Used</span><br/>' +
                        '<span style="font-size:10px;color:#999;">' + targetInvoice.plan_status + ' Plan</span>' +
                        '</div>'
                }
            }]
        };
    }

    openInvoiceDetail(invoice: any) {
        this.currentInvoice = invoice;
        this.showInvoiceDetailModal = true;
    }

    closeInvoiceModals() {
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
        // Use local asset to avoid CORS issues
        const logoUrl = 'assets/images/invoice_logo.png';

        try {
            const imgData = await this.getDataUrl(logoUrl);
            // Add Logo (Top Left)
            // Adjust dimensions to be reasonable for a logo
            doc.addImage(imgData, 'PNG', 14, 10, 40, 30);
        } catch (e) {
            console.warn('Could not load invoice logo:', e);
        }

        // Helpers
        const formatCurrency = (val: any) => 'Rs. ' + (parseFloat(val) || 0).toFixed(2);
        const formatDate = (dateStr: string) => {
            if (!dateStr) return '';
            const d = new Date(dateStr);
            return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        };

        // --- Header ---
        const pageWidth = doc.internal.pageSize.width;

        doc.setFontSize(22);
        doc.setTextColor(44, 62, 80);
        doc.text('INVOICE', pageWidth - 14, 20, { align: 'right' });

        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(`# ${inv.invoice_number}`, pageWidth - 14, 30, { align: 'right' });
        doc.text(`Issued: ${formatDate(inv.issued_date)}`, pageWidth - 14, 35, { align: 'right' });
        doc.text(`Due: ${formatDate(inv.due_date)}`, pageWidth - 14, 40, { align: 'right' });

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

        const companyName = inv.admin_user?.company_name || this.adminData?.company_name || 'Client Company';
        const adminName = inv.admin_user?.name || this.adminData?.name || '';
        const address = inv.admin_user?.address || this.adminData?.address || '';
        const email = inv.admin_user?.email || this.adminData?.email || '';

        doc.text(companyName, toX, yTo + 7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80);

        yTo += 12;
        if (adminName) { doc.text(adminName, toX, yTo); yTo += 5; }
        if (address) { doc.text(address, toX, yTo); yTo += 5; }
        if (email) { doc.text(email, toX, yTo); yTo += 5; }

        let yPos = Math.max(yFrom + 25, yTo + 5);

        // --- Table Data ---
        const getMultiplier = (type: string) => {
            if (type === 'Years') return 12;
            if (type === 'Days') return 0.033;
            return 1;
        };
        const multiplier = getMultiplier(inv.duration_type);
        const durationVal = parseFloat(inv.duration_value) || 0;

        const body = [];

        // --- Calculate Item Totals for Separation ---
        let planBase = 0;

        // HRMS
        if (inv.hrms_qty > 0) {
            const rowTotal = inv.hrms_qty * inv.hrms_price * multiplier * durationVal;
            planBase += rowTotal;
            body.push([
                `HRMS Plan (Duration: ${durationVal} ${inv.duration_type})`,
                inv.hrms_qty,
                formatCurrency(inv.hrms_price),
                formatCurrency(rowTotal)
            ]);
        }

        // ATS
        if (inv.ats_qty > 0) {
            const rowTotal = inv.ats_qty * inv.ats_price * multiplier * durationVal;
            planBase += rowTotal;
            body.push([
                `ATS Plan (Duration: ${durationVal} ${inv.duration_type})`,
                inv.ats_qty,
                formatCurrency(inv.ats_price),
                formatCurrency(rowTotal)
            ]);
        }

        // Installation
        if (inv.one_time_installation_fee > 0) {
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

            // Spacer
            // body.push([{ content: '', colSpan: 4, styles: { cellPadding: 1, fillColor: [255, 255, 255] } }]);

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
        if (inv.addon_total_amount > 0) {
            addonBase = Number(inv.addon_total_amount);

            // Spacer Row
            body.push([{ content: '', colSpan: 4, styles: { cellPadding: 2, fillColor: [255, 255, 255] } }]);

            // Addon Header or Items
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

        // --- Grand Totals (Always Show) ---
        // Spacer
        body.push([{ content: '', colSpan: 4, styles: { cellPadding: 2, fillColor: [255, 255, 255] } }]);

        body.push([
            { content: 'Grand Total (Plan + Addon):', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fontSize: 11, textColor: [46, 125, 50] } },
            { content: formatCurrency(inv.grand_total), styles: { fontStyle: 'bold', halign: 'right', fontSize: 11, textColor: [46, 125, 50] } }
        ]);

        // --- Generate Table ---
        autoTable(doc, {
            startY: yPos + 5,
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

    private getDataUrl(url: string): Promise<string> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.drawImage(img, 0, 0);
                    resolve(canvas.toDataURL('image/png'));
                } else {
                    reject(new Error('Canvas context is null'));
                }
            };
            img.onerror = (error) => reject(error);
            img.src = url;
        });
    }
}
