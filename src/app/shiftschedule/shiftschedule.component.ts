import { Component, OnInit } from '@angular/core';
import { ShiftscheduleService } from '../servicesFiles/shiftschedule.service';
import { AuthService } from '../servicesFiles/auth.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';


@Component({
  selector: 'app-shiftschedule',
  standalone: false,
  templateUrl: './shiftschedule.component.html',
  styleUrl: './shiftschedule.component.scss'
})
export class ShiftscheduleComponent implements OnInit {
    // This property will now be controlled automatically by the LoadingService
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  currentDate = new Date();
  currentMonth = this.currentDate.getMonth();
  currentYear = this.currentDate.getFullYear();
  calendarDays: any[] = [];
  dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  webUserId: number | null = null;
  errorMessage = '';
  allSchedules: any[] = [];

  constructor(
    private shiftService: ShiftscheduleService,
    private authService: AuthService,
    private loadingService: LoadingService
  ) {}

  ngOnInit(): void {
      // Subscribe to the loading service to automatically update the isLoading flag
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    const user = this.authService.getUserData();
    if (user && user.id) {
      this.webUserId = user.id;
      this.loadSchedules();
    } else {
      this.errorMessage = 'User not found in local storage.';
    }
  }

  get monthName() {
    return this.currentDate.toLocaleString('default', { month: 'long' });
  }


  loadSchedules(): void {
    if (!this.webUserId) return;
    this.allSchedules = [];
    this.errorMessage = '';
    this.shiftService.getSchedules(this.webUserId,{}).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.allSchedules = res.data;
          this.generateCalendar();
        } else {
          this.errorMessage = res.message || 'Failed to load schedules';
        }
      },
      error: (err) => {
        console.error('Failed to load schedules', err);
        this.errorMessage = err.error?.message || 'Failed to load schedules';
      }
    });
  }

  generateCalendar(): void {
    const firstDayOfMonth = new Date(this.currentYear, this.currentMonth, 1).getDay();
    const daysInMonth = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();

    this.calendarDays = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      this.calendarDays.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const actualDate = new Date(this.currentYear, this.currentMonth, day);
      const schedules = this.getSchedulesForDay(actualDate);
      const slots = this.generateSlots(day, schedules, actualDate);
      this.calendarDays.push({ date: day, slots });
    }
  }

  isToday(day: number): boolean {
  const today = new Date();
  return (
    day === today.getDate() &&
    this.currentMonth === today.getMonth() &&
    this.currentYear === today.getFullYear()
  );
}

isPastDay(day: number): boolean {
  const today = new Date();
  const current = new Date(this.currentYear, this.currentMonth, day);

  return current < new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

  getSchedulesForDay(day: Date): any[] {
    const schedulesForDay: any[] = [];
    const dayStr = this.formatDate(day);

    this.allSchedules.forEach(schedule => {
      if (schedule.start_date && schedule.end_date) {
        try {
          const startDateStr = this.formatDate(new Date(schedule.start_date));
          const endDateStr = this.formatDate(new Date(schedule.end_date));

          if (dayStr >= startDateStr && dayStr <= endDateStr) {
            if (this.shouldIncludeDay(schedule, day)) {
              const expandedSchedule = {
                ...schedule,
                date: dayStr
              };
              schedulesForDay.push(expandedSchedule);
            }
          }
        } catch (error) {
          console.error('Error processing schedule date range:', error, schedule);
        }
      }
    });

    schedulesForDay.sort((a, b) => a.shift_start.localeCompare(b.shift_start));

    return schedulesForDay;
  }

  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  shouldIncludeDay(schedule: any, day: Date): boolean {
    const dayOfWeek = day.getDay();
    const dayStr = this.formatDate(day);

    if (dayOfWeek === 0) {
      return false;
    }

    if (dayOfWeek === 6) {
      if (schedule.saturday_dates && Array.isArray(schedule.saturday_dates)) {
        return schedule.saturday_dates.includes(dayStr);
      }

      if (schedule.saturday_type) {
        const firstDayOfMonth = new Date(day.getFullYear(), day.getMonth(), 1);
        let firstSaturday = new Date(firstDayOfMonth);
        while (firstSaturday.getDay() !== 6) {
          firstSaturday.setDate(firstSaturday.getDate() + 1);
        }

        const weekNumber = Math.floor((day.getDate() - firstSaturday.getDate()) / 7) + 1;

        const isEvenWeek = weekNumber % 2 === 0;

        if (schedule.saturday_type === 'even' && isEvenWeek) {
          return true;
        }
        if (schedule.saturday_type === 'odd' && !isEvenWeek) {
          return true;
        }
      }
      return false;
    }
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      return true;
    }

    return false;
  }

  generateSlots(day: number, schedules: any[], actualDate: Date): any[] {
    const dayOfWeek = actualDate.getDay();

    if (dayOfWeek === 0) {
      return [{ time: 'Holiday', type: 'holiday-slot', teamName: '', status: 'Holiday' }];
    }

    if (dayOfWeek === 6) {
      if (schedules && schedules.length > 0) {
        return this.createSlotsFromSchedules(schedules);
      } else {
        return [{ time: 'Leave', type: 'leave-slot', teamName: '', status: 'Leave' }];
      }
    }

    if (schedules && schedules.length > 0) {
      return this.createSlotsFromSchedules(schedules);
    } else {
      return [];
    }
  }


  createSlotsFromSchedules(schedules: any[]): any[] {
    return schedules.map(schedule => {
      let timeDisplay = `${schedule.shift_start} - ${schedule.shift_end}`;
      const shiftType = this.getShiftTypeFromTime(schedule.shift_start, schedule.shift_end);

      const slot = {
        time: timeDisplay,
        type: this.getSlotTypeByStatus(schedule.shift_status),
        teamName: schedule.team_name,
        scheduleId: schedule.schedule_ids,
        status: schedule.shift_status,
        employees: schedule.employees || [],
        originalSchedule: schedule,
        shiftType: shiftType
      };

      return slot;
    });
  }


  getShiftTypeFromTime(startTime: string, endTime: string): string {
    const start = parseInt(startTime.split(':')[0]);

    if (start >= 6 && start < 12) {
      return 'Morning';
    } else if (start >= 12 && start < 17) {
      return 'Afternoon';
    } else if (start >= 17 && start < 22) {
      return 'Evening';
    } else {
      return 'Night';
    }
  }


  getSlotTypeByStatus(status: string): string {
    switch (status?.toLowerCase()) {
      case 'scheduled':
        return 'blue-slot';
      case 'completed':
        return 'green-slot';
      case 'missed':
        return 'red-slot';
      case 'pending':
        return 'yellow-slot';
      case 'general':
        return 'general-slot';
      case 'morning':
        return 'morning-slot';
      case 'afternoon':
        return 'afternoon-slot';
      case 'evening':
        return 'evening-slot';
      case 'night':
        return 'night-slot';
      default:
        return 'blue-slot';
    }
  }


  previousMonth(): void {
    this.currentMonth--;
    if (this.currentMonth < 0) {
      this.currentMonth = 11;
      this.currentYear--;
    }
    this.currentDate = new Date(this.currentYear, this.currentMonth);
    this.generateCalendar();
  }


  nextMonth(): void {
    this.currentMonth++;
    if (this.currentMonth > 11) {
      this.currentMonth = 0;
      this.currentYear++;
    }
    this.currentDate = new Date(this.currentYear, this.currentMonth);
    this.generateCalendar();
  }
}
