import { Component, OnInit, Input, SimpleChanges, } from '@angular/core';
import { TimetrackService } from '../servicesFiles/timetracker.service';
import { AuthService } from '../servicesFiles/auth.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ProjectService } from '../servicesFiles/project.service';

@Component({
  selector: 'app-timetrackview',
  standalone: false,
  templateUrl: './timetrackview.component.html',
  styleUrl: './timetrackview.component.scss'
})
export class TimetrackviewComponent implements OnInit {
  // This property will now be controlled automatically by the LoadingService
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  userId!: number;
  trackerData: any;
  attendanceData: any;
  errorMessage: string = '';
  userName: string = '';
  weeklyWorkingHours: string = '0 Hours';
  workTimePerDay: string = '0 Hours';
  breakTimePerDay: string = '0 Hours';

  @Input() percent: number = 0;

  radius: number = 35;
  circumference: number = 2 * Math.PI * this.radius;
  strokeDashoffset: number = 0;

  ngOnChanges(changes: SimpleChanges): void {
    this.updateProgress();
  }



  updateProgress(): void {
    const percentClamped = Math.min(Math.max(this.percent, 0), 100);
    this.strokeDashoffset = this.circumference - (percentClamped / 100) * this.circumference;
  }

  constructor(private timetrackService: TimetrackService,
    private authService: AuthService,
    private loadingService: LoadingService,
    private projectService: ProjectService
  ) { }

  ngOnInit(): void {
    // Subscribe to the loading service to automatically update the isLoading flag
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    const user = this.authService.getUserData();
    if (user) {
      this.userId = user.id;
      this.userName = user.name;
      this.loadDashboardData();
    } else {
      this.errorMessage = 'User not found in local storage.';
    }
  }

  loadDashboardData(): void {
    this.loadingService.show();

    const payload = {
      action: 'get_teams_by_lead',
      user_id: this.userId
    };

    // Existing project fetch
    this.projectService.sendRequest(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.trackerData = {
            projects: this.processTeamLeadProjects(response.team_lead_projects, response.data)
          };
        } else {
          console.error('Unexpected status:', response.status);
        }
        // Check if we can hide loader (if both calls are done, but here we just hide after this or both)
      },
      error: (error) => {
        console.error('Error fetching project teams data:', error);
      }
    });

    // Fetch Time Tracker Data
    this.timetrackService.getTrackerData(this.userId).subscribe({
      next: (response) => {
        this.loadingService.hide();
        if (response.status === 'Success') {
          const data = response.data;
          this.attendanceData = data.attendance_data || [];

          if (data.policies) {
            this.weeklyWorkingHours = data.policies.weekly_working_hours || '0 Hours';
            this.workTimePerDay = data.policies.work_time_per_day || '0 Hours';
            this.breakTimePerDay = data.policies.break_time_per_day || '0 Hours';
          }
        }
      },
      error: (error) => {
        this.loadingService.hide();
        console.error('Error fetching tracker data:', error);
      }
    });
  }

  // ✅ ADD THIS NEW METHOD
  processTeamLeadProjects(projects: any[], teamMembers: any[]): any[] {
    if (!projects || projects.length === 0) return [];

    return projects.map(project => {
      // Find team members for this project
      const membersInProject = teamMembers.filter(member => {
        return member.projects && member.projects.some(
          (p: any) => p.project_id === project.project_id
        );
      });

      return {
        name: project.project_name,
        deadline: project.deadline,
        status: project.status, // Added status
        project_team: membersInProject.map(member => ({
          emp_name: member.emp_name,
          bgColor: this.getRandomColor()
        }))
      };
    });
  }

  // ✅ ADD THIS HELPER METHOD
  getRandomColor(): string {
    const colors = ['#7e57c2', '#42a5f5', '#66bb6a', '#ffa726', '#ef5350', '#ab47bc'];
    return colors[Math.floor(Math.random() * colors.length)];
  }
}
