import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TeamService } from '../servicesFiles/team.service';
import { AuthService } from '../servicesFiles/auth.service';
import { ProjectService } from '../servicesFiles/project.service';
import { TeamMember } from '../models/team-member.model';
import { TeamMainDataService } from '../servicesFiles/team-main-data.service';
import { Observable } from 'rxjs';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

interface TeamMemberWithProjects {
  id: number;
  web_user_id: number;
  emp_name: string;
  emp_id: string;
  team_id: number;
  designation: string;
  department: string;
  gender: string;
  place: string;
  profile_photo: string;
  access: string;
  projects: Array<{
    project_id: number;
    project_name: string;
    project_manager_id: number;
    project_manager_name: string;
    start_date: string;
    deadline: string;
    status?: string;

  }>;
}

@Component({
  selector: 'app-team',
  standalone: false,
  templateUrl: './team.component.html',
  styleUrl: './team.component.scss'
})
export class TeamComponent implements OnInit {
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  department: string = '';
  teamMembers: any[] = [];
  userId!: number;
  errorMessage: string = '';
  userName!: string;
  userMail!: string;
  profilePhoto!: string | null;
  private isBrowser: boolean = false;
  handledProjects: any[] = [];
  empId: string = '';
  styleName: string = '';
  backgroundStyle: string = '';
  teamRoots$: Observable<TeamMember[]> | undefined;

  // New property for team members with projects
  teamMembersWithProjects: TeamMemberWithProjects[] = [];
  teamLeadProjects: any[] = [];
  groupedTeamMembers: any[] = [];
  managerProjects: any[] = []; // Projects for Manager
  isTL: boolean = false;
  isManager: boolean = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private projectService: ProjectService,
    private teamService: TeamService,
    private authService: AuthService,
    private teamMainDataService: TeamMainDataService,
    private loadingService: LoadingService,
    private toastr: ToastrService
  ) { }

  isOpen = false;

  toggleArrow() {
    const icon = document.getElementById('dropdownIcon');
    if (icon) {
      this.isOpen = !this.isOpen;
      icon.classList.toggle('rotate-up', this.isOpen);

      setTimeout(() => {
        this.isOpen = false;
        icon.classList.remove('rotate-up');
      }, 1000);
    }
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    if (isPlatformBrowser(this.platformId)) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        this.userId = user.id;
        this.userName = user.name;
        this.empId = user.emp_id;
        this.profilePhoto = user.employee_details.profile_photo;
        this.userMail = user.email;
        this.styleName = user.admin_user.company_word;

        if (this.styleName === 'ar') {
          this.backgroundStyle = 'url("/assets/images/fuoday/bg/welbg-areg.png")';
        } else {
          this.backgroundStyle = 'url("/assets/images/fuoday/bg/welbg.png")';
        }
      }
    }

    const user = this.authService.getUserData();
    if (user) {
      this.userId = user.id;
      this.teamRoots$ = this.teamMainDataService.getSpecificTeamSubtree(this.userId);



      // Fetch team members (Direct Reports)
      this.teamService.getTeamByUserId(this.userId).subscribe({
        next: (response) => {
          if (response.status === 'Success') {
            this.department = response.data.department;
            this.teamMembers = response.data.team_members;
          }
        },
        error: (err) => {
          this.errorMessage = 'Failed to fetch Team data.';
          console.error(err);
        }
      });

      // Fetch projects for the team lead
      this.projectService.getHandledProjects(this.userId).subscribe({
        next: (response) => {
          if (response.status === 'Success') {
            this.handledProjects = response.data;
          }
        },
        error: (error) => {
          console.error('Failed to fetch projects', error);
        }
      });

      // Conditional Data Loading
      const role = (user as any).role || '';
      const dept = (user as any).department || '';
      const employeeAccess = (user as any).employee_details?.access || '';

      // Normalize string for checking
      const accessLower = employeeAccess.toLowerCase();
      const roleLower = role.toLowerCase();
      const deptLower = dept.toLowerCase();

      // Check for Manager/Management access based on multiple fields
      if (
        accessLower.includes('manager') ||
        accessLower.includes('management') ||
        roleLower === 'manager' ||
        roleLower === 'management'

      ) {
        this.isManager = true;
        this.loadManagerProjects();
      } else {
        // If not manager, try loading Team Lead data
        this.loadTeamLeadData();
      }
    }
  }

  ngOnDestroy(): void {
    if (this.loadingSubscription) {
      this.loadingSubscription.unsubscribe();
    }
  }

  loadTeamLeadData(): void {
    const payload = {
      action: 'get_teams_by_lead',
      user_id: this.userId
    };

    this.projectService.sendRequest(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {

          // Is TL?
          this.isTL = response.is_tl === true;

          // Team Lead Projects
          this.teamLeadProjects = response.team_lead_projects || [];

          // Team members WITH projects (from backend → data)
          this.teamMembersWithProjects = response.data || [];

          // Group for UI
          this.groupTeamMembersByProject();

          console.log("TL:", this.isTL);
          console.log("Members:", this.teamMembersWithProjects);
          console.log("Projects:", this.teamLeadProjects);
        }
      },
      error: (error) => {
        console.error('Failed to load TL data', error);
      }
    });
  }


  groupTeamMembersByProject(): void {
    const projectMap = new Map<number, any>();

    this.teamMembersWithProjects.forEach(member => {
      member.projects.forEach(project => {
        if (!projectMap.has(project.project_id)) {
          projectMap.set(project.project_id, {
            projectId: project.project_id,
            projectName: project.project_name,
            projectManager: project.project_manager_name,
            projectManagerId: project.project_manager_id,
            startDate: project.start_date,
            deadline: project.deadline,
            status: project.status || null,
            buttonsHidden: project.status === 'approved',
            members: []
          });
        }

        const projectGroup = projectMap.get(project.project_id);
        if (!projectGroup.members.find((m: any) => m.web_user_id === member.web_user_id)) {
          projectGroup.members.push({
            web_user_id: member.web_user_id,
            emp_name: member.emp_name,
            emp_id: member.emp_id,
            designation: member.designation,
            department: member.department,
            profile_photo: member.profile_photo
          });
        }
      });
    });

    this.groupedTeamMembers = Array.from(projectMap.values());
    console.log('Grouped team members by project:', this.groupedTeamMembers);

  }

  // ✅ ADD THIS NEW METHOD
  updateProjectStatus(projectId: number, status: string, projectGroup: any): void {
    const payload = {
      action: 'update_project_status',
      project_id: projectId,
      status: status
    };

    this.projectService.sendRequest(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {

          if (status === 'approved') {
            // Hide both buttons
            projectGroup.buttonsHidden = true;

            // Show APPROVED badge
            projectGroup.status = 'approved';

            this.toastr.success('Project approved successfully!', 'Success');
          }

          if (status === 'rejected') {
            // Remove from TL list
            this.groupedTeamMembers = this.groupedTeamMembers.filter(
              (p: any) => p.projectId !== projectId
            );

            // Remove from Manager list
            this.managerProjects = this.managerProjects.filter(
              (p: any) => p.projectId !== projectId
            );

            this.toastr.success('Project rejected and removed!', 'Success');
          }
        }
        else {
          this.toastr.error(response.message || 'Failed to update project status');
        }
      },
      error: () => {
        this.toastr.error('An error occurred while updating project status');
      }
    });
  }

  loadManagerProjects(): void {
    const user = this.authService.getUserData();
    const adminId = user?.admin_user_id;

    const payload = {
      action: 'get_projects_for_manager',
      admin_user_id: adminId
    };

    this.projectService.sendRequest(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.managerProjects = (response.data || []).map((p: any) => ({
            ...p,
            projectId: p.project_id,
            buttonsHidden: p.status === 'approved' || p.status === 'Approved'
          }));

          console.log("Manager Projects Loaded:", this.managerProjects);
        }
      },
      error: (err) => {
        console.error("Failed to load manager projects", err);
      }
    });
  }

}
