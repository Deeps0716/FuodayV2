import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { AdminUserService, Achievement } from '../servicesFiles/admin-user.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';


@Component({
  selector: 'app-achievements',
  standalone: false,
  templateUrl: './achievements.component.html',
  styleUrls: ['./achievements.component.scss'],
})
export class AchievementsComponent implements OnInit {
  // Form state
  formMode: 'create' | 'update' = 'create';
  currentAchievementId: number | null = null;

  // Form fields
  achievementText = '';
  valuesText = '';

  // Component state
  adminUserId!: number;
  successMessage: string = '';
  achievements: Achievement[] = [];
  achievementMessages: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private adminUserService: AdminUserService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    if (typeof localStorage !== 'undefined') {
      const user = JSON.parse(localStorage.getItem('adminData') || '{}');
      this.adminUserId = user.id;
    }
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.achievementMessages = messages.achievements || {};
    });

    if (this.adminUserId) {
      this.loadAchievements();
    }
  }

  loadAchievements(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      action: "read"
    };

    this.adminUserService.saveAchievement(payload).subscribe({
      next: (res: any) => {
        this.achievements = res.data || [];
      },
      error: (err) => {
        console.error('Error fetching achievements:', err);
        this.toastr.error(this.achievementMessages.fetch_failed || 'Failed to load achievements.');
      }
    });
  }


  startEdit(achievement: Achievement): void {
    this.formMode = 'update';
    this.currentAchievementId = achievement.id;
    this.achievementText = achievement.achievement;
    this.valuesText = achievement.values;
    window.scrollTo(0, 0);
  }

  cancelEdit(): void {
    this.formMode = 'create';
    this.currentAchievementId = null;
    this.achievementText = '';
    this.valuesText = '';
    this.successMessage = '';
  }

  submit(): void {
    if (this.formMode === 'create') {
      this.createAchievement();
    } else {
      this.updateAchievement();
    }
  }

  private createAchievement(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      achievement: this.achievementText,
      values: this.valuesText,
      action: 'create',
    };

    this.adminUserService.saveAchievement(payload).subscribe({
      next: () => {
        this.toastr.success(this.achievementMessages.create_success || 'Achievement created successfully!');
        this.loadAchievements();
        this.cancelEdit();
      },
      error: (err) => {
        const msg = err?.error?.message || this.achievementMessages.create_failed || 'Failed to create achievement.';
        this.toastr.error(msg);
      }
    });
  }


  private updateAchievement(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      id: this.currentAchievementId,
      achievement: this.achievementText,
      values: this.valuesText,
      action: 'update',
    };

    this.adminUserService.saveAchievement(payload).subscribe({
      next: () => {
        this.toastr.success(this.achievementMessages.update_success || 'Achievement updated successfully!');
        this.loadAchievements();
        this.cancelEdit();
      },
      error: (err) => {
        const msg = err?.error?.message || this.achievementMessages.update_failed || 'Failed to update achievement.';
        this.toastr.error(msg);
      }
    });
  }


  deleteAchievement(id: number): void {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.adminUserService.saveAchievement(payload).subscribe({
      next: () => {
        this.toastr.success(this.achievementMessages.delete_success || 'Achievement deleted successfully!');
        this.loadAchievements();
        setTimeout(() => (this.successMessage = ''), 3000);
      },
      error: (err) => {
        const msg = err?.error?.message || this.achievementMessages.delete_failed || 'Failed to delete.';
        this.toastr.error(msg);
      },
    });
  }

}
