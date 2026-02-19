import { Component, Input,OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { TeamMember } from '../models/team-member.model';
import { isPlatformBrowser } from '@angular/common';

@Component({
  selector: 'app-team-node',
  standalone: false,
  templateUrl: './team-node.component.html',
  styleUrl: './team-node.component.scss'
})
export class TeamNodeComponent implements OnInit {
  @Input() member!: TeamMember;
  role = '';
  imageBasePath = 'assets/images/fuoday/logo';
  private isBrowser = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
  ){}

  ngOnInit(): void {
    if (!this.member) {
      console.error("No member data passed.");
    }

    // Set default collapse state if undefined
    if (this.member.isCollapsed === undefined) {
      this.member.isCollapsed = false;
    }

    this.isBrowser = isPlatformBrowser(this.platformId);

    if (this.isBrowser) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        this.role = user.role;
      }
    }
  }

  toggleCollapse(event: Event): void {
    event.stopPropagation();
    this.member.isCollapsed = !this.member.isCollapsed;
  }

  onImageError(event: Event): void {
    (event.target as HTMLImageElement).src = `${this.imageBasePath}/default.jpg`;
  }
}
