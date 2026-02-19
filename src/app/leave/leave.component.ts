// Updated TypeScript code for leave.component.ts - Only leaveChartOptions enhanced

import { Component, OnInit } from '@angular/core';
import { LeaveService } from '../servicesFiles/leave.service';
import { AuthService } from '../servicesFiles/auth.service';
import * as Highcharts from 'highcharts';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-leave',
  standalone: false,
  templateUrl: './leave.component.html',
  styleUrls: ['./leave.component.scss']
})
export class LeaveComponent implements OnInit {
  // This property will now be controlled automatically by the LoadingService
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  Highcharts: typeof Highcharts = Highcharts;
  leaveChartOptions: Highcharts.Options = {};
  userId!: number;
  empId: string = '';
  department: string = '';
  employeeName: string = '';
  leaveSummary: any[] = [];
  leaveReport: any[] = [];
  holidays: any[] = [];
  graph: any = {};
  monthlyGraph: any[] = [];
  currentPage = 1;
  itemsPerPage = 5;
  today: string = new Date().toISOString().split('T')[0];
  isLeavePopupOpen = false;

  // Permission Time Model
  permStartHour: string = '01';
  permStartMin: string = '00';
  permStartPeriod: string = 'AM';

  permEndHour: string = '01';
  permEndMin: string = '00';
  permEndPeriod: string = 'AM';

  hours: string[] = Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0'));
  minutes: string[] = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));

  leaveMessages: any = {};

  leaveRequest = {
    web_user_id: 0,
    emp_id: '',
    department: '',
    type: '',
    startDate: '',
    endDate: '',
    reason: '',
    permissionTiming: ''
  };

  isRegulationEditModalOpen = false;
  currentRegulationRecord: any = null;
  regulationEditForm = {
    id: 0,
    emp_id: '',
    employeeName: '',
    type: '',
    from: '',
    to: '',
    status: '',
    regulationReason: '',
    regulationComment: '',
    regulationDate: '',
    regulationStatus: ''
  };

  constructor(
    private leaveService: LeaveService,
    private authService: AuthService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    // Subscribe to the loading service to automatically update the isLoading flag
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    // Subscribe to global messages
    this.globalMessageService.messages$.subscribe(msgs => {
      this.leaveMessages = msgs.leave || {};
    });

    const user = this.authService.getUserData();
    if (user) {
      this.userId = user.id;
      this.empId = user.emp_id;
      this.department = user.employee_details.designation;
      const today = new Date().toISOString().split('T')[0];
      this.leaveRequest = {
        web_user_id: this.userId,
        emp_id: this.empId,
        department: this.department,
        type: '',
        startDate: today,
        endDate: today,
        reason: '',
        permissionTiming: ''
      };

      // Reset time fields
      this.permStartHour = '09';
      this.permStartMin = '00';
      this.permStartPeriod = 'AM';
      this.permEndHour = '06';
      this.permEndMin = '00';
      this.permEndPeriod = 'PM';

      this.fetchLeaveData();
    }
  }

  private fetchLeaveData(): void {
    this.leaveService.getLeaveStatus(this.userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.leaveSummary = response.data.leave_summary || [];
          this.leaveReport = response.data.leave_report || [];
          this.holidays = response.data.holidays || [];
          this.graph = response.data.graph || [];
          this.monthlyGraph = response.data.monthly_graph || [];
          this.employeeName = response.data.emp_name || 'Unknown Employee';

          this.initializeLeaveChart();
          this.initializeMonthlyLeaveChart();
        }
      },
      error: (err) => {
        console.error('Failed to fetch leave data:', err);
      }
    });
  }

  private initializeLeaveChart(): void {
    if (!this.graph || this.graph.length === 0) return;

    const data = this.graph[0];
    const year = data.year || 'Unknown Year';
    const leaveTypes = Object.keys(data).filter(key => key !== 'year' && key !== 'percentage');
    const leaveCounts = leaveTypes.map(type => data[type]);
    const colors = [
      '#4fc3f7',
      '#5c6bc0',
      '#66bb6a',
      '#ff7043',
      '#7986cb',
      '#ec407a',
      '#26c6da',
      '#ef5350',
      '#ffa726',
      '#42a5f5'
    ];

    this.leaveChartOptions = {
      chart: {
        type: 'column',
        style: {
          fontFamily: 'Rajdhani,sans-serif',
        },
        animation: {
          duration: 2000,
          easing: 'easeOutQuart'
        },
        spacing: [20, 20, 20, 20],
        options3d: {
          enabled: true,
          alpha: 10,
          beta: 0,
          depth: 35,
          viewDistance: 25,
          frame: {
            bottom: { size: 1, color: 'rgba(0,0,0,0.02)' },
            back: { size: 1, color: 'rgba(0,0,0,0.04)' }
          }
        }
      },
      title: {
        text: `Leave Overview - ${year}`,
        style: {
          fontSize: '20px',
          fontWeight: '700',
          color: '#2d3748',
          textShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }
      },
      // subtitle: {
      //   text: '3D Interactive Chart',
      //   style: {
      //     fontSize: '12px',
      //     color: '#718096',
      //     fontStyle: 'italic'
      //   }
      // },
      xAxis: {
        categories: leaveTypes,
        title: {
          text: 'Leave Types',
          style: {
            fontSize: '13px',
            color: '#4a5568',
            fontWeight: '600',
            fontFamily: 'Rajdhani,sans-serif',
          }
        },
        labels: {
          style: {
            fontSize: '11px',
            color: '#2d3748',
            fontWeight: '500'
          },
          rotation: -30
        },
        gridLineWidth: 0,
        lineWidth: 2,
        lineColor: '#e2e8f0'
      },
      yAxis: {
        min: 0,
        max: undefined, // Let chart auto-scale properly
        title: {
          text: 'Number of Leaves',
          style: {
            fontSize: '13px',
            color: '#4a5568',
            fontWeight: '600'
          }
        },
        labels: {
          style: {
            fontSize: '11px',
            color: '#2d3748',
            fontWeight: '500'
          }
        },
        gridLineWidth: 1,
        gridLineColor: 'rgba(226, 232, 240, 0.8)',
        allowDecimals: false // Only show integers
      },
      tooltip: {
        backgroundColor: {
          linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
          stops: [
            [0, 'rgba(45, 55, 72, 0.95)'],
            [1, 'rgba(26, 32, 44, 0.95)']
          ]
        },
        style: {
          color: '#fff',
          fontSize: '13px',
          fontWeight: '500'
        },
        borderRadius: 12,
        borderWidth: 0,
        shadow: {
          color: 'rgba(0, 0, 0, 0.3)',
          width: 8,
          offsetX: 0,
          offsetY: 4
        },
        formatter: function () {
          return `<div style="text-align: center; padding: 5px;">
                    <strong style="font-size: 14px;">${this.x}</strong><br/>
                    <span style="color: #63b3ed;">Leaves:</span> <strong style="color: #90cdf4;">${this.y}</strong>
                  </div>`;
        }
      },
      plotOptions: {
        column: {
          depth: 25,
          borderWidth: 1,
          borderRadius: 4,
          grouping: true,
          stacking: undefined,
          dataLabels: {
            enabled: true,
            style: {
              fontSize: '12px',
              fontWeight: '700',
              color: '#ffffff',
              textOutline: '2px contrast',
              textShadow: '0 1px 3px rgba(0,0,0,0.8)'
            },
            formatter: function () {
              return (this.y !== null && this.y !== undefined && this.y > 0) ? this.y : '';
            }
          },
          animation: {
            duration: 1500,
            easing: 'easeOutQuart'
          },
          pointPadding: 0.2,
          groupPadding: 0.1,
          maxPointWidth: 80
        },
        series: {
          animation: {
            duration: 2000,
            easing: 'easeOutQuart'
          }
        }
      },
      series: [{
        name: 'Leaves',
        type: 'column',
        data: leaveCounts.map((count, index) => ({
          y: count,
          color: {
            linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
            stops: [
              [0, colors[index % colors.length]],
              [0.6, this.adjustBrightness(colors[index % colors.length], -15)],
              [1, this.adjustBrightness(colors[index % colors.length], -35)]
            ]
          },
          borderColor: this.adjustBrightness(colors[index % colors.length], -40),
          borderWidth: 1
        })),
        showInLegend: false
      }],
      credits: { enabled: false },
      legend: {
        enabled: false
      }
    };

    // Create chart without complex animations that might interfere
    setTimeout(() => {
      Highcharts.chart('leaveChartContainer', this.leaveChartOptions);
    }, 200);
  }

  // Your original monthlyLeaveChart method - unchanged
  private initializeMonthlyLeaveChart(): void {
    if (!this.monthlyGraph || this.monthlyGraph.length === 0) return;

    const months = this.monthlyGraph.map(entry => entry.month);
    const leaveCounts = this.monthlyGraph.map(entry => entry.leave);
    const primaryColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--primary')
      .trim();

    Highcharts.chart('monthlyLeaveChartContainer', {
      chart: { type: 'line' },
      title: {
        text: 'Monthly Leave Trend',
        style: {
          fontFamily: 'Rajdhani,sans-serif',
        },
      },
      xAxis: {
        categories: months,

        title: {
          text: 'Month',
          style: {
            fontFamily: 'Rajdhani,sans-serif',
          },
        },
        labels: {
          style: {
            fontFamily: 'Rajdhani, sans-serif',
          },
        },
      },
      yAxis: {
        min: 0,
        title: {
          text: 'Leaves Taken',
          style: {
            fontFamily: 'Rajdhani,sans-serif',
          },
        }
      },
      tooltip: {
        pointFormat: '<b>{point.y}</b> leaves taken in {point.category}',
        style: {
          fontFamily: 'Rajdhani,sans-serif',
        },
      },
      series: [{
        name: 'Leaves',

        type: 'line',
        data: leaveCounts,
        color: primaryColor
      }],
      credits: { enabled: false }
    });
  }

  // Helper function to adjust color brightness for gradients
  private adjustBrightness(hex: string, percent: number): string {
    const num = parseInt(hex.replace("#", ""), 16);
    const amt = Math.round(2.55 * percent);
    const R = (num >> 16) + amt;
    const G = (num >> 8 & 0x00FF) + amt;
    const B = (num & 0x0000FF) + amt;
    return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
      (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
      (B < 255 ? B < 1 ? 0 : B : 255))
      .toString(16).slice(1);
  }

  openLeavePopup(): void {
    this.isLeavePopupOpen = true;
  }

  closeLeavePopup(): void {
    this.isLeavePopupOpen = false;
    this.resetLeaveForm();
  }

  resetLeaveForm(): void {
    this.leaveRequest = {
      web_user_id: this.userId,
      emp_id: this.empId,
      department: this.department,
      type: '',
      startDate: this.today,
      endDate: this.today,
      reason: '',
      permissionTiming: ''
    };

    // Reset time fields
    this.permStartHour = '09';
    this.permStartMin = '00';
    this.permStartPeriod = 'AM';
    this.permEndHour = '06';
    this.permEndMin = '00';
    this.permEndPeriod = 'PM';
  }

  submitLeaveRequest(): void {
    const payload: any = {
      emp_id: this.leaveRequest.emp_id,
      department: this.leaveRequest.department,
      type: this.leaveRequest.type,
      from: this.leaveRequest.startDate,
      to: this.leaveRequest.endDate,
      reason: this.leaveRequest.reason,
      web_user_id: this.leaveRequest.web_user_id,
    };
    if (this.leaveRequest.type === 'Permission') {
      const startTime = `${this.permStartHour}:${this.permStartMin} ${this.permStartPeriod}`;
      const endTime = `${this.permEndHour}:${this.permEndMin} ${this.permEndPeriod}`;
      payload.permission_timing = `${startTime} - ${endTime}`;
    }
    const validation = this.leaveService.validateLeaveRequest(payload);
    if (!validation.isValid) {
      console.error('Validation errors:', validation.errors);
      this.toastr.warning(this.leaveMessages.fill_required_fields || "Please fill all required fields correctly.");
      return;
    }

    this.leaveService.addLeaveRequest(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.leaveMessages.leave_submitted_success || "Leave request submitted successfully!");
        this.closeLeavePopup();
        this.fetchLeaveData();
      },
      error: (err: any) => {
        console.error('Error submitting leave request:', err);
        this.toastr.error(this.leaveMessages.leave_submit_error || "Error submitting leave request. Please try again.");
      }
    });
  }

  openRegulationEditModalWithSelection(): void {
    if (this.selectedLeave) {
      this.openRegulationEditModal(this.selectedLeave);
    } else {
      console.warn('No leave record selected for regulation.');
      this.toastr.warning(this.leaveMessages.select_record_regulate || "Please select a leave record to regulate.");
    }
  }

  openRegulationEditModal(report: any): void {
    this.currentRegulationRecord = report;
    this.isRegulationEditModalOpen = true;
    this.regulationEditForm = {
      id: report.id,
      emp_id: report.emp_id || this.empId,
      employeeName: this.employeeName,
      type: report.type || '',
      from: report.from ? this.formatDateForInput(report.from) : '',
      to: report.to ? this.formatDateForInput(report.to) : '',
      status: report.status || '',
      regulationReason: report.regulation_reason || '',
      regulationComment: report.regulation_comment || '',
      regulationDate: report.regulation_date ? this.formatDateForInput(report.regulation_date) : this.today,
      regulationStatus: report.regulation_status || ''
    };
  }

  closeRegulationEditModal(): void {
    this.isRegulationEditModalOpen = false;
    this.currentRegulationRecord = null;
    this.regulationEditForm = {
      id: 0,
      emp_id: '',
      employeeName: '',
      type: '',
      from: '',
      to: '',
      status: '',
      regulationReason: '',
      regulationComment: '',
      regulationDate: '',
      regulationStatus: ''
    };
  }

  submitRegulationEdit(): void {
    if (this.currentRegulationRecord && this.regulationEditForm.id) {
      const payload: any = {
        id: this.regulationEditForm.id,
        type: this.regulationEditForm.type,
        from: this.regulationEditForm.from,
        to: this.regulationEditForm.to,
        status: this.regulationEditForm.status,
        regulation_date: this.regulationEditForm.regulationDate,
        regulation_reason: this.regulationEditForm.regulationReason,
        regulation_comment: this.regulationEditForm.regulationComment
      };
      this.leaveService.regulateLeave(payload).subscribe({
        next: (res) => {
          this.toastr.success(this.leaveMessages.regulation_submitted_success || "Leave regulation submitted successfully!");
          this.selectedLeave = null; // Reset selection
          this.closeRegulationEditModal();
          setTimeout(() => {
            this.fetchLeaveData();
          }, 500);
        },
        error: (err) => {
          console.error('Error regulating leave:', err);
          this.toastr.error(this.leaveMessages.regulation_submit_error || "Error submitting leave regulation. Please try again.");
        }
      });
    } else {
      console.error('No leave record selected for regulation or missing ID.');
      this.toastr.error(this.leaveMessages.no_record_selected || "No leave record selected for regulation.");
    }
  }

  formatDateForInput(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      const parts = dateString.split(/[-/]/);
      if (parts.length === 3) {
        const [day, month, year] = parts;
        const reformattedDate = new Date(`${year}-${month}-${day}`);
        if (!isNaN(reformattedDate.getTime())) {
          return reformattedDate.toISOString().split('T')[0];
        }
      }
      return '';
    }
    return date.toISOString().split('T')[0];
  }

  getStatusColorClass(status: string): string {
    return this.leaveService.getStatusColorClass(status);
  }

  formatDate(dateString: string, format: string = 'dd/MM/yyyy'): string {
    return this.leaveService.formatDate(dateString, format);
  }

  calculateLeaveDays(fromDate: string, toDate: string): number {
    return this.leaveService.calculateLeaveDays(fromDate, toDate);
  }

  selectedLeave: any = null;

  toggleSelection(report: any): void {
    if (this.selectedLeave === report) {
      this.selectedLeave = null;
    } else {
      this.selectedLeave = report;
    }
  }

  isRegulatable(report: any): boolean {
    const isAllowedType = report.type !== 'Permission';
    const isNotRegulated = !report.regulation_status;
    return isAllowedType && isNotRegulated;
  }
}
