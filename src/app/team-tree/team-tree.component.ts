import { Component, OnInit } from '@angular/core';
import { TeamMainDataService } from '../servicesFiles/team-main-data.service';
import { AuthService } from '../servicesFiles/auth.service';
import { TeamMember } from '../models/team-member.model';

@Component({
  selector: 'app-team-tree',
  standalone: false,
  templateUrl: './team-tree.component.html',
  styleUrl: './team-tree.component.scss'
})
export class TeamTreeComponent implements OnInit {

  userId!: number;
  teamTree: TeamMember[] = [];

  constructor(
    private teamMainDataService: TeamMainDataService,
    private authService: AuthService,
  ) {}

  ngOnInit(): void {

    const user = this.authService.getUserData();

    if (!user) {
      console.error("User not found");
      return;
    }

    this.userId = user.id;
    const payload = {
      action: 'get_reportees',
      id: this.userId
    };

    this.teamMainDataService.handleEmployeeActions(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.teamTree = response.data;
        }
      },
      error: (err) => {
        console.error("Error fetching reportees", err);
      }
    });
  }
}
