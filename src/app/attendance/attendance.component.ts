import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import * as Highcharts from 'highcharts';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { AttendanceService } from '../servicesFiles/attendance.service';
import { AuthService } from '../servicesFiles/auth.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
} from '@angular/forms';
import { DatePipe } from '@angular/common';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

// Try to import and initialize Highcharts 3D module
try {
  const Highcharts3D = require('highcharts/highcharts-3d');
  if (typeof Highcharts3D === 'function') {
    Highcharts3D(Highcharts);
  }
} catch (error) {
  console.warn('Highcharts 3D module not available, using regular chart');
}

Highcharts.setOptions({
  time: { useUTC: false },
  chart: {
    style: { fontFamily: '"Rajdhani", sans-serif' },
  },
  accessibility: { enabled: false },
} as unknown as Highcharts.Options);

@Component({
  selector: 'app-attendance',
  standalone: false,
  templateUrl: './attendance.component.html',
  styleUrls: ['./attendance.component.scss'],
  providers: [DatePipe],
})
export class AttendanceComponent implements OnInit, OnDestroy {
  // This property will now be controlled automatically by the LoadingService
  private modalRef: any = null;
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  userId!: number;
  attendanceData: any;
  currentMonthCount: any;
  currentMonthDisplay: any;
  currentMonth: any;
  monthCount: any;
  attendanceViewData: any;
  currentDateObj: Date = new Date();

  //  LATE ARRIVAL PROPERTIES (only for current user)
  lateArrivalData: any = null;
  lateArrivalStats: any = {
    total_late_arrivals: 0,
    total_late_minutes: 0,
    average_late_minutes: 0,
    late_arrival_percentage: 0,
    late_arrivals_details: [],
  };

  //  EARLY ARRIVAL PROPERTIES (only for current user)
  earlyArrivalData: any = null;
  earlyArrivalStats: any = {
    total_early_arrivals: 0,
    total_early_minutes: 0,
    average_early_minutes: 0,
    early_arrival_percentage: 0,
    early_arrivals_details: [],
  };

  //  PUNCTUAL ARRIVAL PROPERTIES (only for current user)
  punctualArrivalData: any = null;
  punctualArrivalStats: any = {
    total_punctual_arrivals: 0,
    total_working_days: 0,
    punctual_streak: 0,
    punctual_arrival_percentage: 0,
    punctual_arrivals_details: [],
  };

  // UPDATE YOUR ABSENT DATA PROPERTIES
  absentData: any = null;
  absentStats: any = {
    employee_name: '',
    total_absent_days: 0,
    total_working_days: 0, // This will be calculated from total attendance records
    consecutive_absent_days: 0, // This will be calculated
    absent_percentage: 0,
    absent_records: [], // Change from absent_details to absent_records
  };

  //  FILTER AND SEARCH PROPERTIES FOR MY LATE ARRIVALS
  myLateArrivalsSearchTerm: string = '';
  myLateArrivalsSelectedMonth: number = 0;
  myLateArrivalsSelectedYear: number = 0;
  myLateArrivalsStartDate: string = '';
  myLateArrivalsEndDate: string = '';

  //  FILTER AND SEARCH PROPERTIES FOR MY EARLY ARRIVALS
  myEarlyArrivalsSearchTerm: string = '';
  myEarlyArrivalsSelectedMonth: number = 0;
  myEarlyArrivalsSelectedYear: number = 0;
  myEarlyArrivalsStartDate: string = '';
  myEarlyArrivalsEndDate: string = '';

  //  FILTER AND SEARCH PROPERTIES FOR MY PUNCTUAL ARRIVALS
  myPunctualArrivalsSearchTerm: string = '';
  myPunctualArrivalsSelectedMonth: number = 0;
  myPunctualArrivalsSelectedYear: number = 0;
  myPunctualArrivalsStartDate: string = '';
  myPunctualArrivalsEndDate: string = '';
  myPunctualArrivalsCurrentPage = 1;

  //  FILTER AND SEARCH PROPERTIES FOR MY ABSENT DAYS
  myAbsentSearchTerm: string = '';
  myAbsentSelectedMonth: number = 0;
  myAbsentSelectedYear: number = 0;
  myAbsentStartDate: string = '';
  myAbsentEndDate: string = '';
  myAbsentCurrentPage = 1;

  errorMessage: string = '';
  currentPage = 1;
  itemsPerPage = 5;
  myLateArrivalsCurrentPage = 1;
  myEarlyArrivalsCurrentPage = 1;
  graph: any[] = [];
  currentDate: string;
  Highcharts: typeof Highcharts = Highcharts;
  chartOptions: Highcharts.Options = {};
  currentTime: string = '';
  greeting: string = '';
  private intervalId: any;
  @ViewChild('attendanceModal') attendanceModal: any;
  @ViewChild('lateArrivalModal') lateArrivalModal: any;
  @ViewChild('earlyArrivalModal') earlyArrivalModal: any;
  @ViewChild('punctualArrivalModal') punctualArrivalModal: any;
  @ViewChild('absentModal') absentModal: any;
  @ViewChild('editAttendanceModal') editAttendanceModal: any;

  // Month-Year Filter Variables
  months = [
    { name: 'January', value: 1 },
    { name: 'February', value: 2 },
    { name: 'March', value: 3 },
    { name: 'April', value: 4 },
    { name: 'May', value: 5 },
    { name: 'June', value: 6 },
    { name: 'July', value: 7 },
    { name: 'August', value: 8 },
    { name: 'September', value: 9 },
    { name: 'October', value: 10 },
    { name: 'November', value: 11 },
    { name: 'December', value: 12 },
  ];
  years: number[] = [];
  selectedMonth: number = 0;
  selectedYear: number = 0;
  filteredDays: any[] = [];
  filterStartDate: string = '';
  filterEndDate: string = '';

  editAttendanceForm!: FormGroup;
  isSaving = false;
  attendanceMessages: any = {};

  //  GETTER FOR FILTERED MY LATE ARRIVALS
  get filteredMyLateArrivals(): any[] {
    let filtered = this.lateArrivalStats?.late_arrivals_details || [];

    // Apply filters independently - if any filter is set, apply it
    if (
      this.myLateArrivalsSearchTerm.trim() ||
      this.myLateArrivalsStartDate ||
      this.myLateArrivalsEndDate ||
      this.myLateArrivalsSelectedMonth > 0 ||
      this.myLateArrivalsSelectedYear > 0
    ) {
      filtered = filtered.filter((item: any) => {
        let matches = true;

        // Search filter
        if (this.myLateArrivalsSearchTerm.trim()) {
          const searchTerm = this.myLateArrivalsSearchTerm.toLowerCase();
          const itemMatchesSearch =
            item.date?.toLowerCase().includes(searchTerm) ||
            item.checkin_time?.toLowerCase().includes(searchTerm) ||
            item.current_status?.toLowerCase().includes(searchTerm) ||
            item.hours_minutes_late?.toLowerCase().includes(searchTerm);

          if (!itemMatchesSearch) {
            matches = false;
          }
        }

        // Date range filter
        if (this.myLateArrivalsStartDate && this.myLateArrivalsEndDate) {
          const itemDate = new Date(item.date);
          const startDate = new Date(this.myLateArrivalsStartDate);
          const endDate = new Date(this.myLateArrivalsEndDate);
          if (itemDate < startDate || itemDate > endDate) {
            matches = false;
          }
        }

        // Month filter
        if (this.myLateArrivalsSelectedMonth > 0) {
          const itemDate = new Date(item.date);
          if (itemDate.getMonth() + 1 !== +this.myLateArrivalsSelectedMonth) {
            matches = false;
          }
        }

        // Year filter
        if (this.myLateArrivalsSelectedYear > 0) {
          const itemDate = new Date(item.date);
          if (itemDate.getFullYear() !== +this.myLateArrivalsSelectedYear) {
            matches = false;
          }
        }

        return matches;
      });
    }

    return filtered;
  }

  //  GETTER FOR FILTERED MY EARLY ARRIVALS
  get filteredMyEarlyArrivals(): any[] {
    let filtered = this.earlyArrivalStats?.early_arrivals_details || [];

    // Apply filters independently - if any filter is set, apply it
    if (
      this.myEarlyArrivalsSearchTerm.trim() ||
      this.myEarlyArrivalsStartDate ||
      this.myEarlyArrivalsEndDate ||
      this.myEarlyArrivalsSelectedMonth > 0 ||
      this.myEarlyArrivalsSelectedYear > 0
    ) {
      filtered = filtered.filter((item: any) => {
        let matches = true;

        // Search filter
        if (this.myEarlyArrivalsSearchTerm.trim()) {
          const searchTerm = this.myEarlyArrivalsSearchTerm.toLowerCase();
          const itemMatchesSearch =
            item.date?.toLowerCase().includes(searchTerm) ||
            item.checkin_time?.toLowerCase().includes(searchTerm) ||
            item.current_status?.toLowerCase().includes(searchTerm) ||
            item.hours_minutes_early?.toLowerCase().includes(searchTerm);

          if (!itemMatchesSearch) {
            matches = false;
          }
        }

        // Date range filter
        if (this.myEarlyArrivalsStartDate && this.myEarlyArrivalsEndDate) {
          const itemDate = new Date(item.date);
          const startDate = new Date(this.myEarlyArrivalsStartDate);
          const endDate = new Date(this.myEarlyArrivalsEndDate);
          if (itemDate < startDate || itemDate > endDate) {
            matches = false;
          }
        }

        // Month filter
        if (this.myEarlyArrivalsSelectedMonth > 0) {
          const itemDate = new Date(item.date);
          if (itemDate.getMonth() + 1 !== +this.myEarlyArrivalsSelectedMonth) {
            matches = false;
          }
        }

        // Year filter
        if (this.myEarlyArrivalsSelectedYear > 0) {
          const itemDate = new Date(item.date);
          if (itemDate.getFullYear() !== +this.myEarlyArrivalsSelectedYear) {
            matches = false;
          }
        }

        return matches;
      });
    }

    return filtered;
  }

  // UPDATE YOUR GETTER FOR FILTERED ABSENT DAYS
  get filteredMyAbsent(): any[] {
    // Use absent_records instead of absent_details
    let filtered = this.absentStats?.absent_records || [];

    // Apply filters independently - if any filter is set, apply it
    if (
      this.myAbsentSearchTerm.trim() ||
      this.myAbsentStartDate ||
      this.myAbsentEndDate ||
      this.myAbsentSelectedMonth > 0 ||
      this.myAbsentSelectedYear > 0
    ) {
      filtered = filtered.filter((item: any) => {
        let matches = true;

        // Search filter
        if (this.myAbsentSearchTerm.trim()) {
          const searchTerm = this.myAbsentSearchTerm.toLowerCase();
          const itemMatchesSearch =
            item.date?.toLowerCase().includes(searchTerm) ||
            item.emp_name?.toLowerCase().includes(searchTerm) ||
            item.status?.toLowerCase().includes(searchTerm) ||
            item.checkin?.toLowerCase().includes(searchTerm);

          if (!itemMatchesSearch) {
            matches = false;
          }
        }

        // Date range filter
        if (this.myAbsentStartDate && this.myAbsentEndDate) {
          const itemDate = new Date(item.date);
          const startDate = new Date(this.myAbsentStartDate);
          const endDate = new Date(this.myAbsentEndDate);
          if (itemDate < startDate || itemDate > endDate) {
            matches = false;
          }
        }

        // Month filter
        if (this.myAbsentSelectedMonth > 0) {
          const itemDate = new Date(item.date);
          if (itemDate.getMonth() + 1 !== +this.myAbsentSelectedMonth) {
            matches = false;
          }
        }

        // Year filter
        if (this.myAbsentSelectedYear > 0) {
          const itemDate = new Date(item.date);
          if (itemDate.getFullYear() !== +this.myAbsentSelectedYear) {
            matches = false;
          }
        }

        return matches;
      });
    }

    return filtered;
  }

  // Opens the attendance modal and loads attendance data for the user
  openAttendanceModal(): void {
    const user = this.authService.getUserData();
    if (!user || !user.id) {
      console.warn('User not found or invalid');
      return;
    }

    const userId = user.id;
    this.attendanceService.getAllAttendance(userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.attendanceViewData = response.data;

          // Prepare year list
          const allDates: Date[] = (this.attendanceViewData || [])
            .map((d: any) => new Date(d.date))
            .filter((date: Date) => !isNaN(date.getTime()));
          this.years = [
            ...new Set<number>(allDates.map((d: Date) => d.getFullYear())),
          ];

          this.filteredDays = this.attendanceViewData.sort((a: any, b: any) => {
            return new Date(b.date).getTime() - new Date(a.date).getTime();
          });
          this.modalService.open(this.attendanceModal, { size: 'lg' });

          // ✅ Ensure monthCount is always an object
          this.monthCount = response.month_wise_count || {};

          // Get current date details
          const now = new Date();
          const currentMonthName = now.toLocaleString('en-US', {
            month: 'long',
          }); // "September"
          const currentYear = now.getFullYear(); // 2025

          // Get total days in this month
          const totalDaysInMonth = new Date(
            currentYear,
            now.getMonth() + 1,
            0
          ).getDate();

          // Find matching key from API response
          const apiMonthKey = Object.keys(this.monthCount).find(
            (key) =>
              key.includes(currentMonthName) &&
              key.includes(currentYear.toString())
          );

          // Assign count safely
          this.currentMonthCount = apiMonthKey
            ? this.monthCount[apiMonthKey]
            : 0;

          // Final display format (like "5/30")
          this.currentMonthDisplay = `${this.currentMonthCount}/${totalDaysInMonth}`;

          // Also keep readable month label (like "September 2025")
          this.currentMonth = `${currentMonthName} ${currentYear}`;
        } else {
          console.warn('Attendance fetch returned unsuccessful status');
          this.toastr.error(this.attendanceMessages.unable_retrieve_data || 'Unable to retrieve attendance data.');
        }
      },
      error: (error) => {
        console.error('Attendance fetch failed:', error);
        this.toastr.error(
          this.attendanceMessages.fetch_data_failed || 'Failed to fetch attendance data. Please try again later.'
        );
      },
    });
  }

  // Filters the attendance table by selected month and year
  applyFilter(): void {
    this.filteredDays = this.attendanceViewData.filter((d: any) => {
      const date = new Date(d.date);
      return (
        (!this.selectedMonth || date.getMonth() + 1 === +this.selectedMonth) &&
        (!this.selectedYear || date.getFullYear() === +this.selectedYear)
      );
    });
  }

  // Clears the attendance table filters
  clearFilters(): void {
    this.selectedMonth = 0;
    this.selectedYear = 0;
    this.filteredDays = this.attendanceViewData;
  }
  //  GETTER FOR FILTERED MY PUNCTUAL ARRIVALS
  get filteredMyPunctualArrivals(): any[] {
    let filtered = this.punctualArrivalStats?.punctual_arrivals_details || [];

    // Apply filters independently - if any filter is set, apply it
    if (
      this.myPunctualArrivalsSearchTerm.trim() ||
      this.myPunctualArrivalsStartDate ||
      this.myPunctualArrivalsEndDate ||
      this.myPunctualArrivalsSelectedMonth > 0 ||
      this.myPunctualArrivalsSelectedYear > 0
    ) {
      filtered = filtered.filter((item: any) => {
        let matches = true;

        // Search filter
        if (this.myPunctualArrivalsSearchTerm.trim()) {
          const searchTerm = this.myPunctualArrivalsSearchTerm.toLowerCase();
          const itemMatchesSearch =
            item.date?.toLowerCase().includes(searchTerm) ||
            item.checkin_time?.toLowerCase().includes(searchTerm) ||
            item.current_status?.toLowerCase().includes(searchTerm) ||
            item.checkout_time?.toLowerCase().includes(searchTerm);

          if (!itemMatchesSearch) {
            matches = false;
          }
        }

        // Date range filter
        if (
          this.myPunctualArrivalsStartDate &&
          this.myPunctualArrivalsEndDate
        ) {
          const itemDate = new Date(item.date);
          const startDate = new Date(this.myPunctualArrivalsStartDate);
          const endDate = new Date(this.myPunctualArrivalsEndDate);
          if (itemDate < startDate || itemDate > endDate) {
            matches = false;
          }
        }

        // Month filter
        if (this.myPunctualArrivalsSelectedMonth > 0) {
          const itemDate = new Date(item.date);
          if (
            itemDate.getMonth() + 1 !==
            +this.myPunctualArrivalsSelectedMonth
          ) {
            matches = false;
          }
        }

        // Year filter
        if (this.myPunctualArrivalsSelectedYear > 0) {
          const itemDate = new Date(item.date);
          if (itemDate.getFullYear() !== +this.myPunctualArrivalsSelectedYear) {
            matches = false;
          }
        }

        return matches;
      });
    }

    return filtered;
  }

  constructor(
    private attendanceService: AttendanceService,
    private authService: AuthService,
    private modalService: NgbModal,
    private fb: FormBuilder,
    private loadingService: LoadingService,
    private datePipe: DatePipe,
    private toastr: ToastrService, // Inject DatePipe
    private globalMessageService: GlobalMessageService
  ) {
    const today = new Date();
    this.currentDate = today.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    window.addEventListener('popstate', () => {
    if (this.modalRef) {
      this.modalRef.close();
      this.modalRef = null;
    }
  });
    {
      this.currentDateObj = new Date(); // Set current date
      this.currentDateObj.setHours(0, 0, 0, 0); // Normalize to start of day for comparison

      const today = new Date();
      this.currentDate = this.datePipe.transform(today, 'dd MMMM yyyy') || ''; // Use DatePipe for consistency

      // Initialize the edit attendance form with new form control names
      this.editAttendanceForm = this.fb.group({
        id: [null],
        empid: ['', Validators.required],
        name: ['', Validators.required],
        date: ['', Validators.required],
        regulation_logon: [''], // Renamed from 'logon'
        regulation_logoff: [''], // Renamed from 'logoff'
        reason: ['', Validators.required],
      });

      // --- FIX APPLIED HERE: Inline arrow function for the custom validator ---
      this.editAttendanceForm.setValidators(
        (formGroup: AbstractControl): { [key: string]: any } | null => {
          // Ensure the AbstractControl is actually a FormGroup
          if (!(formGroup instanceof FormGroup)) {
            return null;
          }

          const control1 = formGroup.controls['regulation_logon'];
          const control2 = formGroup.controls['regulation_logoff'];

          // Defensive check: ensure controls exist before accessing their values
          if (!control1 || !control2) {
            console.warn(
              'One or both regulation time controls not found in the form group.'
            );
            return null;
          }
          if (!control1.value && !control2.value) {
            return { atLeastOneTimeRequired: true };
          }

          if (formGroup.errors && formGroup.errors['atLeastOneTimeRequired']) {
            const currentErrors = { ...formGroup.errors };
            delete currentErrors['atLeastOneTimeRequired'];
            if (Object.keys(currentErrors).length === 0) {
              formGroup.setErrors(null);
            } else {
              formGroup.setErrors(currentErrors);
            }
          }

          return null; // Return null if validation passes for this specific group rule
        }
      );
    }
  }

  // ngOnInit(): void {
  //     // Subscribe to the loading service to automatically update the isLoading flag
  //   this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
  //     this.isLoading = isLoading;
  //   });

  //   this.updateTimeAndGreeting();
  //   this.intervalId = setInterval(() => {
  //     this.updateTimeAndGreeting();
  //   }, 1000);
  //   this.fetchAttendanceData();
  //   this.fetchLateArrivalData();
  //   this.fetchEarlyArrivalData();
  //   this.fetchPunctualArrivalData();
  //   this.populateYearsArray();
  //   this.fetchAbsentData();
  // }
  ngOnInit(): void {
    // Subscribe to global messages
    this.globalMessageService.messages$.subscribe(msgs => {
      this.attendanceMessages = msgs.attendance || {};
    });

    const user = this.authService.getUserData();
    if (!user || !user.id) {
      console.warn('User not found or invalid');
      return;
    }

    const userId = user.id;
    this.attendanceService.getAllAttendance(userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.attendanceViewData = response.data;


          this.monthCount = response.month_wise_count || {};


          const now = new Date();
          const currentMonthName = now.toLocaleString('en-US', {
            month: 'long',
          });
          const currentYear = now.getFullYear();
          this.currentMonth = `${currentMonthName} ${currentYear}`;


          const totalDaysInMonth = new Date(
            currentYear,
            now.getMonth() + 1,
            0
          ).getDate();


          const apiMonthKey = Object.keys(this.monthCount).find(
            (key) =>
              key.includes(currentMonthName) &&
              key.includes(currentYear.toString())
          );

          this.currentMonthCount = apiMonthKey
            ? this.monthCount[apiMonthKey]
            : 0;


          this.currentMonthDisplay = `${this.currentMonthCount}/${totalDaysInMonth}`;
        }
      },
      error: (error) => {
        console.error('Attendance fetch failed:', error);
        this.toastr.error(
          this.attendanceMessages.fetch_data_failed || 'Failed to fetch attendance data. Please try again later.'
        );
      },
    });

    // Other initializations
    this.loadingSubscription = this.loadingService.loading$.subscribe(
      (isLoading) => {
        this.isLoading = isLoading;
      }
    );

    this.updateTimeAndGreeting();
    this.intervalId = setInterval(() => {
      this.updateTimeAndGreeting();
    }, 1000);

    this.fetchAttendanceData();
    this.fetchLateArrivalData();
    this.fetchEarlyArrivalData();
    this.fetchPunctualArrivalData();
    this.populateYearsArray();
    this.fetchAbsentData();

  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  updateTimeAndGreeting(): void {
    const now = new Date();
    this.currentTime = now.toLocaleTimeString();

    const hour = now.getHours();
    if (hour < 12) {
      this.greeting = 'Good Morning';
    } else if (hour < 18) {
      this.greeting = 'Good Afternoon';
    } else {
      this.greeting = 'Good Evening';
    }
  }
  fetchLateArrivalData(): void {
    const user = this.authService.getUserData();
    if (!user) return;

    this.userId = user.id;

    this.attendanceService.getAttendanceAnalytics(this.userId, 'late')
      .subscribe({
        next: (response) => {
          if (response.status === 'Success') {

            this.lateArrivalData = response.data;

            this.lateArrivalStats = {
              total_late_arrivals: response.data.total_late_arrivals || 0,
              total_late_minutes: response.data.total_late_minutes || 0,
              average_late_minutes: response.data.average_late_minutes || 0,
              late_arrival_percentage: response.data.late_arrival_percentage || 0,
              late_arrivals_details: response.data.late_arrivals_details || [],
            };
          }
        },
        error: (err) => {
          console.error('Failed to fetch late arrival data:', err);

          this.lateArrivalStats = {
            total_late_arrivals: 0,
            total_late_minutes: 0,
            average_late_minutes: 0,
            late_arrival_percentage: 0,
            late_arrivals_details: [],
          };
        },
      });
  }

  fetchEarlyArrivalData(): void {
    const user = this.authService.getUserData();
    if (!user) return;

    this.userId = user.id;

    this.attendanceService.getAttendanceAnalytics(this.userId, 'early').subscribe({
      next: (response) => {
        if (response.status === 'Success') {

          this.earlyArrivalData = response.data;

          this.earlyArrivalStats = {
            total_early_arrivals: response.data.total_early_arrivals || 0,
            total_early_minutes: response.data.total_early_minutes || 0,
            average_early_minutes: response.data.average_early_minutes || 0,
            early_arrival_percentage: response.data.early_arrival_percentage || 0,
            early_arrivals_details: response.data.early_arrivals_details || [],
          };
        }
      },
      error: (err) => {
        console.error('Failed to fetch early arrival data:', err);

        this.earlyArrivalStats = {
          total_early_arrivals: 0,
          total_early_minutes: 0,
          average_early_minutes: 0,
          early_arrival_percentage: 0,
          early_arrivals_details: [],
        };
      },
    });
  }


  fetchPunctualArrivalData(): void {
    const user = this.authService.getUserData();
    if (!user) return;

    this.userId = user.id;

    this.attendanceService.getAttendanceAnalytics(this.userId, 'punctual')
      .subscribe({
        next: (response) => {
          if (response.status === 'Success') {

            this.punctualArrivalData = response.data;

            this.punctualArrivalStats = {
              total_punctual_arrivals: response.data.total_punctual_arrivals || 0,
              total_working_days: response.data.total_working_days || 0,
              punctual_streak: response.data.punctual_streak || 0,
              punctual_arrival_percentage:
                response.data.punctual_arrival_percentage || 0,
              punctual_arrivals_details:
                response.data.punctual_arrivals_details || [],
            };
          }
        },
        error: (err) => {
          console.error('Failed to fetch punctual arrival data:', err);

          this.punctualArrivalStats = {
            total_punctual_arrivals: 0,
            total_working_days: 0,
            punctual_streak: 0,
            punctual_arrival_percentage: 0,
            punctual_arrivals_details: [],
          };
        },
      });
  }


  fetchAttendanceData(): void {
    const user = this.authService.getUserData();
    if (!user) return;

    this.userId = user.id;
    this.attendanceService.getAttendance(this.userId, 12).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.attendanceData = response.data;

          this.graph = response.data.graph;

          // Ensure we have at least 12 months of data
          const expandedGraph = this.generateFullYearData(this.graph);
          const { months, present, absent, leave, permission } =
            this.transformData(expandedGraph);

          this.chartOptions = {
            chart: {
              type: 'column',
              options3d: {
                enabled: true,
                alpha: 12,
                beta: 20,
                depth: 200,
                viewDistance: 25,
              },
              style: {
                fontFamily: 'Rajdhani,sans-serif',
              },
              animation: {
                duration: 3000,
                easing: 'easeOutBounce',
              },
            },
            title: {
              text: 'Attendance Chart (3D)',
              style: {
                fontSize: '20px',
                fontWeight: 'bold',
              },
            },
            xAxis: {
              categories: months,
              crosshair: true,
              labels: {
                skew3d: true,
                style: {
                  fontSize: '13px',
                },
              },
            },
            yAxis: {
              min: 0,
              title: {
                text: 'Days',
                style: { fontSize: '18px', fontWeight: '700' },
              },
              labels: {
                skew3d: true,
                style: {
                  fontSize: '13px',
                },
              },
            },
            credits: { enabled: false },
            tooltip: {
              shared: true,
              valueSuffix: ' days',
            },
            plotOptions: {
              column: {
                stacking: undefined, // Remove stacking to create grouped bars
                depth: 60,
                grouping: true,
                groupZPadding: 10,
                pointPadding: 0.05,
                groupPadding: 0.15,
                borderWidth: 2,
                borderColor: '#FFFFFF',
                animation: {
                  duration: 1500,
                  easing: 'easeOutQuart',
                },
                dataLabels: {
                  enabled: true,
                  style: {
                    fontSize: '11px',
                    fontWeight: 'bold',
                    color: '#FFFFFF',
                    textOutline: '1px contrast',
                  },
                },
              },
              series: {
                animation: {
                  duration: 1800,
                  easing: 'easeOutCubic',
                },
              },
            },
            series: [
              {
                name: 'Present',
                data: present,
                type: 'column',
                color: {
                  linearGradient: { x1: 0, y1: 0, x2: 1, y2: 0 }, // horizontal (left → right)
                  stops: [
                    [0, '#000'], // 0% → black
                    [0.38, '#0f84f5'], // 38% → blue
                    [1, '#000'], // 100% → black
                  ],
                },
                animation: {
                  duration: 1000,
                  easing: 'easeOutQuart',
                },
              },
              {
                name: 'Absent',
                data: absent,
                type: 'column',
                color: {
                  linearGradient: { x1: 1, y1: 0, x2: 0, y2: 1 }, // ≈ -60deg
                  stops: [
                    [0.0, '#d4f0ff'],
                    [0.15, '#a6d7ff'],
                    [0.3, '#69b3ff'],
                    [0.45, '#77a8ed'],
                    [0.6, '#71adf1'],
                    [0.75, '#8bb5ef'],
                    [0.9, '#a6d7ff'],
                    [1.0, '#d4f0ff'],
                  ],
                },
                animation: {
                  duration: 1200,
                  easing: 'easeOutCubic',
                },
              },
              {
                name: 'Leave',
                data: leave,
                type: 'column',
                color: {
                  linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
                  stops: [
                    [0, '#818cf8'], // light indigo-blue
                    [0.5, '#4f46e5'], // indigo
                    [1, '#312e81'], // dark indigo/navy
                  ],
                },
                animation: {
                  duration: 1400,
                  easing: 'easeOutBounce',
                },
              },
            ],
          };
        }
      },
      error: (err) => {
        this.errorMessage = 'Failed to fetch attendance data.';
        console.error(err);
      },
    });
  }
  fetchAbsentData(): void {
    const user = this.authService.getUserData();
    if (!user) return;

    this.userId = user.id;

    this.attendanceService.getAttendanceAnalytics(this.userId, 'absent')
      .subscribe({
        next: (response) => {
          if (response.status === 'Success') {

            this.absentData = response.data;

            const totalAbsentDays = response.data.total_absent_days || 0;
            const absentRecords = response.data.absent_records || [];

            // Your existing calculations
            const consecutiveAbsent =
              this.calculateConsecutiveAbsentDays(absentRecords);

            const totalWorkingDays =
              this.calculateTotalWorkingDays(absentRecords);

            this.absentStats = {
              employee_name: response.data.employee_name || '',
              total_absent_days: totalAbsentDays,
              total_working_days: totalWorkingDays,
              consecutive_absent_days: consecutiveAbsent,
              absent_percentage: response.data.absent_percentage || 0,
              absent_records: absentRecords,
            };
          }
        },
        error: (err) => {
          console.error('Failed to fetch absent data:', err);

          this.absentStats = {
            employee_name: '',
            total_absent_days: 0,
            total_working_days: 0,
            consecutive_absent_days: 0,
            absent_percentage: 0,
            absent_records: [],
          };
        },
      });
  }

  // ADD HELPER METHODS TO CALCULATE MISSING METRICS
  calculateConsecutiveAbsentDays(absentRecords: any[]): number {
    if (!absentRecords || absentRecords.length === 0) return 0;

    // Sort records by date
    const sortedRecords = absentRecords.sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    let maxConsecutive = 0;
    let currentConsecutive = 0;
    let previousDate: Date | null = null;

    for (const record of sortedRecords) {
      const currentDate = new Date(record.date);

      if (previousDate) {
        const dayDifference = Math.floor(
          (currentDate.getTime() - previousDate.getTime()) /
          (1000 * 60 * 60 * 24)
        );

        if (dayDifference === 1) {
          // Consecutive day
          currentConsecutive++;
        } else {
          // Not consecutive, reset counter
          maxConsecutive = Math.max(maxConsecutive, currentConsecutive);
          currentConsecutive = 1;
        }
      } else {
        currentConsecutive = 1;
      }

      previousDate = currentDate;
    }

    return Math.max(maxConsecutive, currentConsecutive);
  }

  calculateTotalWorkingDays(absentRecords: any[]): number {
    if (!absentRecords || absentRecords.length === 0) return 0;

    // This is a simple calculation - you might want to fetch actual working days
    // For now, assuming each absent day represents part of total working days
    // You could also make a separate API call to get total attendance records
    return Math.max(absentRecords.length * 5, 20); // Rough estimate
  }

  parseAttendanceValue(value: any): number {
    if (value == null || value === '') return 0;

    const str = String(value).trim();
    const parts = str.split(' ');
    let total = 0;

    for (let part of parts) {
      if (part.includes('/')) {
        const [num, den] = part.split('/').map(Number);
        if (!isNaN(num) && !isNaN(den) && den !== 0) {
          total += num / den;
        }
      } else {
        const num = parseFloat(part);
        if (!isNaN(num)) {
          total += num;
        }
      }
    }

    return total;
  }

  // Method to expand graph data to show 12 months
  expandGraphData(graph: any[]): any[] {

    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const monthNames = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];

    // Create 12 months of data starting from January of current year
    const expandedData: any[] = [];

    for (let i = 0; i < 12; i++) {
      const monthName = monthNames[i];

      // Try multiple ways to find existing data for this month
      const existingData = graph.find((item) => {
        if (!item.month) return false;

        const itemMonth = item.month.toLowerCase();
        const targetMonth = monthName.toLowerCase();

        // Check for exact match, partial match, or month abbreviation
        return (
          itemMonth === targetMonth ||
          itemMonth.includes(targetMonth.substring(0, 3)) ||
          targetMonth.includes(itemMonth) ||
          itemMonth.includes(targetMonth)
        );
      });

      if (existingData) {
        // Use existing data but ensure month name is standardized
        expandedData.push({
          ...existingData,
          month: monthName,
        });
      } else {
        // Add placeholder data for missing months
        expandedData.push({
          month: monthName,
          present: 0,
          absent: 0,
          leave: 0,
          permission: 0,
        });
      }
    }

    return expandedData;
  }

  // Method to generate recent months data (current month and previous months)
  generateFullYearData(graph: any[]): any[] {


    const monthNames = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];

    const currentDate = new Date();
    const currentMonthIndex = currentDate.getMonth(); // 0-based (0 = January, 8 = September)

    const recentMonthsData: any[] = [];

    // Generate 12 months starting from current month going backwards
    for (let i = 0; i < 12; i++) {
      // Calculate month index (going backwards from current month)
      let monthIndex = currentMonthIndex - i;
      let year = currentDate.getFullYear();

      // Handle previous year months
      if (monthIndex < 0) {
        monthIndex = 12 + monthIndex; // Convert negative to positive (e.g., -1 becomes 11)
        year = year - 1;
      }

      const monthName = monthNames[monthIndex];

      // Try to find existing data for this month
      let monthData = null;

      if (graph && graph.length > 0) {
        monthData = graph.find((item) => {
          if (!item.month) return false;
          const itemMonth = item.month.toLowerCase();
          const targetMonth = monthName.toLowerCase();
          return (
            itemMonth.includes(targetMonth.substring(0, 3)) ||
            targetMonth.includes(itemMonth.substring(0, 3))
          );
        });
      }

      // Use existing data or create placeholder
      recentMonthsData.push({
        month: `${monthName} ${year}`,
        present: monthData ? monthData.present : 0,
        absent: monthData ? monthData.absent : 0,
        leave: monthData ? monthData.leave : 0,
        permission: monthData ? monthData.permission : 0,
      });
    }


    return recentMonthsData;
  }

  transformData(graph: any[]): any {
    const months: string[] = [];
    const present: number[] = [];
    const absent: number[] = [];
    const leave: number[] = [];
    const permission: number[] = [];

    graph.forEach((entry) => {
      months.push(entry.month);
      present.push(this.parseAttendanceValue(entry.present));
      absent.push(this.parseAttendanceValue(entry.absent));
      leave.push(this.parseAttendanceValue(entry.leave));
      permission.push(this.parseAttendanceValue(entry.permission));
    });

    return { months, present, absent, leave, permission };
  }
  formatTimeForInput(timeString: string): string {
    if (!timeString) {
      return '';
    }
    // Split by ':' and take the first two parts (hours and minutes)
    const parts = timeString.split(':');
    if (parts.length >= 2) {
      return `${parts[0]}:${parts[1]}`;
    }
    return ''; // Return empty if format is unexpected
  }
  openEditAttendanceForm(attendanceRecord?: any): void {
    const user = this.authService.getUserData();
    if (!user) {
      console.warn('User data not available.');
      this.toastr.error(this.attendanceMessages.user_data_not_found_form || 'User data not found. Cannot open attendance form.');
      return;
    }

    this.editAttendanceForm.reset(); // Clear previous values

    // Default to today's date in YYYY-MM-DD format
    const today = new Date();
    const todayFormatted = this.datePipe.transform(today, 'yyyy-MM-dd') || '';

    // Always set basic user info
    this.editAttendanceForm.patchValue({
      empid: user.emp_id,
      name: user.name,
      reason: '', // Reason should always be entered fresh for a new regulation request
    });

    if (attendanceRecord) {
      this.editAttendanceForm.patchValue({
        id: attendanceRecord.id,
        date:
          this.datePipe.transform(attendanceRecord.date, 'yyyy-MM-dd') || '',
        regulation_logon: this.formatTimeForInput(
          attendanceRecord.regulation_checkin || attendanceRecord.checkin
        ),
        regulation_logoff: this.formatTimeForInput(
          attendanceRecord.regulation_checkout || attendanceRecord.checkout
        ),
      });
    } else {
      // New regulation request - default to today's date, regulation times are blank
      this.editAttendanceForm.patchValue({
        id: null,
        date: todayFormatted,
        regulation_logon: '',
        regulation_logoff: '',
      });
    }

    this.modalService.open(this.editAttendanceModal, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false,
    });
  }

  saveAttendanceEdit(): void {
    // Mark all fields as touched to display validation messages before checking overall validity
    this.editAttendanceForm.markAllAsTouched();

    if (this.editAttendanceForm.invalid) {
      if (this.editAttendanceForm.errors?.['atLeastOneTimeRequired']) {
        this.toastr.error(
          this.attendanceMessages.regulation_time_required || 'Please provide either a Log On (Regulation) or Log Off (Regulation) time for the regulation request.'
        );
      } else {
        this.toastr.error(
          this.attendanceMessages.fill_required_fields_form || 'Please fill in all required fields and correct any errors in the form.'
        );
      }
      return;
    }

    const formData = this.editAttendanceForm.value;

    this.isSaving = true; // Set loading state

    // Prepare request data according to your Laravel API expectations
    const requestData = {
      web_user_id: this.userId,
      date: formData.date,
      reason: formData.reason,
      regulation_date: formData.date, // Using the same date as regulation_date
      regulation_checkin: formData.regulation_logon
        ? formData.regulation_logon + ':00'
        : null, // Add seconds if needed
      regulation_checkout: formData.regulation_logoff
        ? formData.regulation_logoff + ':00'
        : null, // Add seconds if needed
    };


    this.attendanceService.submitRegulationRequest(requestData).subscribe({
      next: (response) => {
        this.isSaving = false;

        if (response.status === 'success') {
          this.toastr.success(
            this.attendanceMessages.regulation_submitted_success || 'Attendance regulation request submitted successfully!'
          );
          this.modalService.dismissAll(); // Dismiss the edit modal

          // Refresh the main attendance data shown on the dashboard
          this.fetchAttendanceData();

          setTimeout(() => {
            this.openAttendanceModal(); // This will re-fetch data for the detailed view and open the modal
          }, 100);
        } else {
          console.error('API returned unsuccessful status:', response);
          this.toastr.error(
            `${this.attendanceMessages.regulation_submitted_failed || 'Failed to submit attendance regulation request: '}${response.message || 'Unknown error'
            }`
          );
        }
      },
      error: (err) => {
        this.isSaving = false;
        console.error('Error submitting attendance regulation request:', err);

        let errorMessage = this.attendanceMessages.regulation_submit_error || 'Error submitting attendance regulation request.';

        // Handle Laravel validation errors (from the API response)
        if (err.error) {
          if (err.error.message) {
            errorMessage = err.error.message;
          }

          // Handle Laravel validation errors structure from API (e.g., {'errors': {'field': ['msg']}})
          if (err.error.errors) {
            const validationErrors = [];
            for (const key in err.error.errors) {
              if (err.error.errors.hasOwnProperty(key)) {
                // Capitalize the key for better display
                const readableKey = key
                  .replace(/_/g, ' ')
                  .replace(/\b\w/g, (char) => char.toUpperCase());
                validationErrors.push(
                  `${readableKey}: ${err.error.errors[key].join(', ')}`
                );
              }
            }
            if (validationErrors.length > 0) {
              errorMessage +=
                '\n\nValidation errors from server:\n' +
                validationErrors.join('\n');
            }
          }
        } else if (err.message) {
          errorMessage = err.message;
        }
        this.toastr.error(errorMessage);
      },
    });
  }

  //  POPULATE YEARS ARRAY
  populateYearsArray(): void {
    const currentYear = new Date().getFullYear();
    this.years = [];
    for (let year = currentYear; year >= currentYear - 5; year--) {
      this.years.push(year);
    }
  }

  // Opens the late arrival modal and refreshes current user data
openLateArrivalModal(): void {
  this.fetchLateArrivalData();

  history.pushState({ modal: true }, '');

  this.modalRef = this.modalService.open(this.lateArrivalModal, { size: 'xl' });

  this.modalRef.result.finally(() => {
    this.modalRef = null;
  });
}

  // Opens the early arrival modal and refreshes current user data
openEarlyArrivalModal(): void {
  this.fetchEarlyArrivalData();

  history.pushState({ modal: true }, '');

  this.modalRef = this.modalService.open(this.earlyArrivalModal, { size: 'xl' });

  this.modalRef.result.finally(() => {
    this.modalRef = null;
  });
}

  // Opens the punctual arrival modal and refreshes current user data
openPunctualArrivalModal(): void {
  this.fetchPunctualArrivalData();

  history.pushState({ modal: true }, '');

  this.modalRef = this.modalService.open(this.punctualArrivalModal, { size: 'xl' });

  this.modalRef.result.finally(() => {
    this.modalRef = null;
  });
}

  // Opens the absent modal and refreshes current user data
openAbsentModal(): void {
  this.fetchAbsentData();

  history.pushState({ modal: true }, '');

  this.modalRef = this.modalService.open(this.absentModal, { size: 'xl' });

  this.modalRef.result.finally(() => {
    this.modalRef = null;
  });
}

  // Returns a string representing the late percentage trend
  getLatePercentageTrend(): string {
    const percentage = this.lateArrivalStats?.late_arrival_percentage || 0;
    if (percentage > 15) return 'High';
    if (percentage > 8) return 'Medium';
    return 'Low';
  }

  // Returns a string representing the early percentage trend
  getEarlyPercentageTrend(): string {
    const percentage = this.earlyArrivalStats?.early_arrival_percentage || 0;
    if (percentage > 50) return 'Excellent';
    if (percentage > 25) return 'Good';
    return 'Average';
  }

  // Returns a string representing the punctual percentage trend
  getPunctualPercentageTrend(): string {
    const percentage =
      this.punctualArrivalStats?.punctual_arrival_percentage || 0;
    if (percentage > 90) return 'Excellent';
    if (percentage > 70) return 'Good';
    if (percentage > 50) return 'Average';
    return 'Needs Improvement';
  }

  // Returns a string representing the absent percentage trend
  getAbsentPercentageTrend(): string {
    const percentage = this.absentStats?.absent_percentage || 0;
    if (percentage > 10) return 'High';
    if (percentage > 5) return 'Medium';
    return 'Low';
  }

  // Returns a CSS class for the late percentage trend
  getTrendColorClass(): string {
    const percentage = this.lateArrivalStats?.late_arrival_percentage || 0;
    if (percentage > 15) return 'text-danger';
    if (percentage > 8) return 'text-warning';
    return 'text-success';
  }

  // Returns a CSS class for the early percentage trend
  getEarlyTrendColorClass(): string {
    const percentage = this.earlyArrivalStats?.early_arrival_percentage || 0;
    if (percentage > 50) return 'text-success';
    if (percentage > 25) return 'text-info';
    return 'text-secondary';
  }

  // Returns a CSS class for the punctual percentage trend
  getPunctualTrendColorClass(): string {
    const percentage =
      this.punctualArrivalStats?.punctual_arrival_percentage || 0;
    if (percentage > 70) return 'text-success';
    if (percentage > 50) return 'text-warning';
    return 'text-secondary';
  }

  // Returns a CSS class for the absent percentage trend
  getAbsentTrendColorClass(): string {
    const percentage = this.absentStats?.absent_percentage || 0;
    if (percentage > 10) return 'text-danger';
    if (percentage > 5) return 'text-warning';
    return 'text-success';
  }

  // Formats a number of minutes as a human-readable string
  formatLateDuration(minutes: number): string {
    if (!minutes || minutes <= 0) {
      return '0m';
    }
    if (minutes < 60) {
      return `${Math.round(minutes)}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    return remainingMinutes > 0
      ? `${hours}h ${remainingMinutes}m`
      : `${hours}h`;
  }

  // Formats a number of minutes as a human-readable string for early arrivals
  formatEarlyDuration(minutes: number): string {
    if (!minutes || minutes <= 0) {
      return '0m';
    }
    if (minutes < 60) {
      return `${Math.round(minutes)}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    return remainingMinutes > 0
      ? `${hours}h ${remainingMinutes}m`
      : `${hours}h`;
  }

  // Clears all filters for my late arrivals
  clearMyLateArrivalsFilters(): void {
    this.myLateArrivalsSearchTerm = '';
    this.myLateArrivalsSelectedMonth = 0;
    this.myLateArrivalsSelectedYear = 0;
    this.myLateArrivalsStartDate = '';
    this.myLateArrivalsEndDate = '';
    this.myLateArrivalsCurrentPage = 1;
  }

  // Clears all filters for my early arrivals
  clearMyEarlyArrivalsFilters(): void {
    this.myEarlyArrivalsSearchTerm = '';
    this.myEarlyArrivalsSelectedMonth = 0;
    this.myEarlyArrivalsSelectedYear = 0;
    this.myEarlyArrivalsStartDate = '';
    this.myEarlyArrivalsEndDate = '';
    this.myEarlyArrivalsCurrentPage = 1;
  }

  // Clears all filters for my punctual arrivals
  clearMyPunctualArrivalsFilters(): void {
    this.myPunctualArrivalsSearchTerm = '';
    this.myPunctualArrivalsSelectedMonth = 0;
    this.myPunctualArrivalsSelectedYear = 0;
    this.myPunctualArrivalsStartDate = '';
    this.myPunctualArrivalsEndDate = '';
    this.myPunctualArrivalsCurrentPage = 1;
  }

  // Clears all filters for my absent days
  clearMyAbsentFilters(): void {
    this.myAbsentSearchTerm = '';
    this.myAbsentSelectedMonth = 0;
    this.myAbsentSelectedYear = 0;
    this.myAbsentStartDate = '';
    this.myAbsentEndDate = '';
    this.myAbsentCurrentPage = 1;
  }

  // Downloads the attendance table as CSV
  downloadCSV(): void {
    const isAll = this.selectedMonth === 0 && this.selectedYear === 0;
    const dataToExport = isAll ? this.attendanceViewData : this.filteredDays;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const rows = dataToExport.map((day: any, index: number) => ({
      'S.No': index + 1,
      Date: new Date(day.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      Name: day.emp_name || day.name || 'Unknown',
      'Log on': day.checkin || '',
      'Log off': day.checkout || '',
      'Total Hours': day.worked_hours || '',
      Status: day.status || '',
    }));
    let csv = 'S.No,Date,Name,Log on,Log off,Total Hours,Status\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},${row['Date']},${row['Name']},${row['Log on']},${row['Log off']},${row['Total Hours']},${row['Status']}\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'Attendance_Report.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Downloads my late arrivals as CSV
  downloadMyLateArrivalsCSV(): void {
    const dataToExport = this.filteredMyLateArrivals;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const rows = dataToExport.map((lateDay: any, index: number) => ({
      'S.No': index + 1,
      Date: new Date(lateDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      'Check-in Time': lateDay.checkin_time || '',
      'Minutes Late': lateDay.minutes_late || '',
      'Duration Late': lateDay.hours_minutes_late || '',
      Status: lateDay.current_status || '',
    }));
    let csv = 'S.No,Date,Check-in Time,Minutes Late,Duration Late,Status\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},${row['Date']},${row['Check-in Time']},${row['Minutes Late']},${row['Duration Late']},${row['Status']}\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'My_Late_Arrivals.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Downloads my early arrivals as CSV
  downloadMyEarlyArrivalsCSV(): void {
    const dataToExport = this.filteredMyEarlyArrivals;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const rows = dataToExport.map((earlyDay: any, index: number) => ({
      'S.No': index + 1,
      Date: new Date(earlyDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      'Check-in Time': earlyDay.checkin_time || '',
      'Minutes Early': earlyDay.minutes_early || '',
      'Duration Early': earlyDay.hours_minutes_early || '',
      Status: earlyDay.current_status || '',
    }));
    let csv = 'S.No,Date,Check-in Time,Minutes Early,Duration Early,Status\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},${row['Date']},${row['Check-in Time']},${row['Minutes Early']},${row['Duration Early']},${row['Status']}\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'My_Early_Arrivals.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Downloads my punctual arrivals as CSV
  downloadMyPunctualArrivalsCSV(): void {
    const dataToExport = this.filteredMyPunctualArrivals;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const rows = dataToExport.map((punctualDay: any, index: number) => ({
      'S.No': index + 1,
      Date: new Date(punctualDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      'Check-in Time': punctualDay.checkin_time || '',
      'Expected Time': punctualDay.expected_time || '',
      Punctuality: 'On Time',
      Status: punctualDay.current_status || '',
    }));
    let csv = 'S.No,Date,Check-in Time,Expected Time,Punctuality,Status\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},${row['Date']},${row['Check-in Time']},${row['Expected Time']},${row['Punctuality']},${row['Status']}\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'My_Punctual_Arrivals.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Downloads my punctual arrivals as PDF
  downloadMyPunctualArrivalsPDF(): void {
    const dataToExport = this.filteredMyPunctualArrivals;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('My Punctual Arrivals Report', 14, 15);
    const headers = [
      [
        'S.No',
        'Date',
        'Check-in Time',
        'Expected Time',
        'Punctuality',
        'Status',
      ],
    ];
    const rows = dataToExport.map((punctualDay: any, index: number) => [
      index + 1,
      new Date(punctualDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      punctualDay.checkin_time || '',
      punctualDay.expected_time || '',
      'On Time',
      punctualDay.current_status || '',
    ]);
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('My_Punctual_Arrivals.pdf');
  }

  // Downloads the attendance table as PDF
  downloadPDF(): void {
    const isAll = this.selectedMonth === 0 && this.selectedYear === 0;
    const dataToExport = isAll ? this.attendanceViewData : this.filteredDays;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Attendance Report', 14, 15);
    const headers = [
      ['S.No', 'Date', 'Name', 'Log on', 'Log off', 'Total Hours', 'Status'],
    ];
    const rows = dataToExport.map((day: any, index: number) => [
      index + 1,
      new Date(day.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      day.emp_name || day.name || 'Unknown',
      day.checkin || '',
      day.checkout || '',
      day.worked_hours || '',
      day.status || '',
    ]);
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('Attendance_Report.pdf');
  }

  // Downloads my late arrivals as PDF
  downloadMyLateArrivalsPDF(): void {
    const dataToExport = this.filteredMyLateArrivals;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('My Late Arrivals Report', 14, 15);
    const headers = [
      [
        'S.No',
        'Date',
        'Check-in Time',
        'Minutes Late',
        'Duration Late',
        'Status',
      ],
    ];
    const rows = dataToExport.map((lateDay: any, index: number) => [
      index + 1,
      new Date(lateDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      lateDay.checkin_time || '',
      lateDay.minutes_late || '',
      lateDay.hours_minutes_late || '',
      lateDay.current_status || '',
    ]);
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('My_Late_Arrivals.pdf');
  }

  // Downloads my early arrivals as PDF
  downloadMyEarlyArrivalsPDF(): void {
    const dataToExport = this.filteredMyEarlyArrivals;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('My Early Arrivals Report', 14, 15);
    const headers = [
      [
        'S.No',
        'Date',
        'Check-in Time',
        'Minutes Early',
        'Duration Early',
        'Status',
      ],
    ];
    const rows = dataToExport.map((earlyDay: any, index: number) => [
      index + 1,
      new Date(earlyDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      earlyDay.checkin_time || '',
      earlyDay.minutes_early || '',
      earlyDay.hours_minutes_early || '',
      earlyDay.current_status || '',
    ]);
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('My_Early_Arrivals.pdf');
  }

  //Downloads Absent as CSV
  downloadMyAbsentCSV(): void {
    const dataToExport = this.filteredMyAbsent;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }

    const rows = dataToExport.map((absentDay: any, index: number) => ({
      'S.No': index + 1,
      Date: new Date(absentDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      Day: new Date(absentDay.date).toLocaleDateString('en-GB', {
        weekday: 'long',
      }),
      'Employee Name': absentDay.emp_name || 'Not Specified',
      'Check-in': absentDay.checkin || 'Not Available',
      Status: absentDay.status || 'Absent',
    }));

    let csv = 'S.No,Date,Day,Employee Name,Check-in,Status\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},"${row['Date']}","${row['Day']}","${row['Employee Name']}","${row['Check-in']}","${row['Status']}"\n`;
    });

    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'My_Absent_Days.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Downloads Absent as PDF
  downloadMyAbsentPDF(): void {
    const dataToExport = this.filteredMyAbsent;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.attendanceMessages.no_data_export || 'No data available to export.');
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('My Absent Days Report', 14, 15);

    const headers = [
      ['S.No', 'Date', 'Day', 'Employee Name', 'Check-in', 'Status'],
    ];
    const rows = dataToExport.map((absentDay: any, index: number) => [
      index + 1,
      new Date(absentDay.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      new Date(absentDay.date).toLocaleDateString('en-GB', {
        weekday: 'short',
      }),
      absentDay.emp_name || 'Not Specified',
      absentDay.checkin || 'Not Available',
      absentDay.status || 'Absent',
    ]);

    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });

    doc.save('My_Absent_Days.pdf');
  }
}
