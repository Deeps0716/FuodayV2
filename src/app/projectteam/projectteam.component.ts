import { Component, OnInit } from '@angular/core';
import { ProjectteamService } from '../servicesFiles/projectteam.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

interface TeamMember {
  member_id: string;
  member: string;
  role: string;
}

@Component({
  selector: 'app-projectteam',
  standalone: false,
  templateUrl: './projectteam.component.html',
  styleUrl: './projectteam.component.scss'
})
export class ProjectteamComponent implements OnInit {

  adminUserId: number = 0;
  projectsList: any[] = []; // store all projects
  projectTeamMessages: any = {};

  formMode: 'create' | 'update' = 'create';
  currentProjectId: number | null = null;

  projectData = {
    id: undefined,   // ADD THIS
    name: '',
    domain: '',
    project_manager_id: '',
    project_manager_name: '',
    progress: '',
    client: '',
    comment: '',
    deadline: '',
    team: [] as TeamMember[],
    action: 'create'
  };


  constructor(private projectteamService: ProjectteamService, private toastr: ToastrService, private globalMessageService: GlobalMessageService) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.projectTeamMessages = messages.projectteam || {};
    });
    this.loadProjects();
  }


  loadProjects() {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.projectteamService.saveProject(payload).subscribe({
      next: (res: any) => {
        this.projectsList = res.data || [];
      },
      error: (err) => {
        this.toastr.error(this.projectTeamMessages.fetch_failed || 'Failed to load projects.');
      }
    });
  }


  addTeamMember() {
    this.projectData.team.push({
      member_id: '',
      member: '',
      role: ''
    });
  }

  submitProject() {
    const payload = {
      ...this.projectData,
      admin_user_id: this.adminUserId
    };

    if (this.projectData.action === 'create') {
      delete payload.id;
    }

    this.projectteamService.saveProject(payload).subscribe({
      next: () => {
        if (this.projectData.action === 'create') {
          this.toastr.success(this.projectTeamMessages.create_success || 'Project created successfully!');
        } else {
          this.toastr.success(this.projectTeamMessages.update_success || 'Project updated successfully!');
        }
        this.resetForm();
        this.loadProjects();
      },
      error: (err) => {
        const msg = err?.error?.message || this.projectTeamMessages.save_failed || 'Failed to save project.';
        this.toastr.error(msg);
      }
    });
  }


  deleteProject(projectId: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: projectId,
      action: 'delete'
    };

    this.projectteamService.saveProject(payload).subscribe({
      next: () => {
        this.toastr.success(this.projectTeamMessages.delete_success || 'Project deleted successfully!');
        this.loadProjects();
      },
      error: (err) => {
        const msg = err?.error?.message || this.projectTeamMessages.delete_failed || 'Failed to delete project.';
        this.toastr.error(msg);
      }
    });
  }


  editProject(p: any) {
    this.formMode = 'update';
    this.currentProjectId = p.id;
    this.projectData = {
      id: p.id,
      name: p.name,
      domain: p.domain,
      project_manager_id: p.project_manager_id,
      project_manager_name: p.project_manager_name,
      progress: p.progress,
      client: p.client,
      comment: p.comment,
      deadline: p.deadline,
      team: [],
      action: 'update'
    };
  }



  resetForm() {
    this.formMode = 'create';
    this.currentProjectId = null;
    this.projectData = {
      id: undefined,
      name: '',
      domain: '',
      project_manager_id: '',
      project_manager_name: '',
      progress: '',
      client: '',
      comment: '',
      deadline: '',
      team: [],
      action: 'create'
    };
  }

}
