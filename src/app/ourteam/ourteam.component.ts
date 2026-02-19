import { Component, OnInit } from '@angular/core';
import { WebUserEmpService } from '../servicesFiles/webuseremp.service';
import { OurteamService } from '../servicesFiles/ourteam.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-ourteam',
  standalone: false,
  templateUrl: './ourteam.component.html',
  styleUrl: './ourteam.component.scss'
})
export class OurteamComponent implements OnInit {
  userId: number | null = null;
  orgData: any = {
    name: 'Thikse',
    title: 'Headquarters',
    children: []
  };
  isModalOpen: boolean = false;
  filteredUsers: any[] = [];
  allUsers: any[] = [];
  currentNode: any = null;

  ourTeamMessages: any = {};

  // Custom Delete Popup State
  showDeletePopup: boolean = false;
  nodeToDelete: any = null;

  constructor(
    private webUserEmpService: WebUserEmpService,
    private ourteamService: OurteamService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.ourTeamMessages = messages.ourteam || {};
    });
    this.initData();
  }

  initData(): void {
    const adminDataString = localStorage.getItem('adminData');
    if (adminDataString) {
      try {
        const adminData = JSON.parse(adminDataString);
        this.userId = adminData.id || adminData.web_user_id || adminData.admin_user_id;
        if (this.orgData.name === 'Thikse' && adminData.company_word) {
          this.orgData.name = adminData.company_word;
        } else if (this.orgData.name === 'Thikse' && adminData.name) {
          this.orgData.name = adminData.name;
        }

        if (this.userId) {
          this.fetchAllUsers(this.userId, 'admin');
          this.loadHierarchy(this.userId);
        }
      } catch (e) {
        console.error('Error parsing adminData', e);
      }
    } else {
      const userDataString = localStorage.getItem('userData');
      if (userDataString) {
        try {
          const userData = JSON.parse(userDataString);
          const adminId = userData.admin_user_id;
          const webUserId = userData.id || userData.web_user_id;
          if (this.orgData.name === 'Thikse' && userData.admin_user && userData.admin_user.company_word) {
            this.orgData.name = userData.admin_user.company_word;
          }

          if (adminId) {
            this.userId = adminId;
            this.fetchAllUsers(webUserId, 'user');
            this.loadHierarchy(adminId);
          } else {
            console.warn('No admin_user_id found for this user.');
          }
        } catch (e) {
          console.error('Error parsing userData', e);
        }
      } else {
        console.warn('No adminData or userData found.');
      }
    }
  }

  isEditRootModalOpen: boolean = false;
  tempRootData: any = { name: '', title: '' };

  editRootDetails(event: Event) {
    event.stopPropagation();
    this.tempRootData = {
      name: this.orgData.name,
      title: this.orgData.title
    };
    this.isEditRootModalOpen = true;
  }

  closeEditRootModal() {
    this.isEditRootModalOpen = false;
  }

  updateRootDetails() {
    if (this.tempRootData.name && this.tempRootData.name.trim() !== '') {
      this.orgData.name = this.tempRootData.name;
      this.orgData.title = this.tempRootData.title;
      this.saveHierarchy();
      this.isEditRootModalOpen = false;
    } else {
      this.toastr.warning(this.ourTeamMessages.company_name_required || 'Company Name is required');
    }
  }

  fetchAllUsers(userId: number, type: string = 'admin') {
    this.webUserEmpService.getWebUserById(userId, type).subscribe({
      next: (res) => {
        if (res.status === 'Success' && res.data && Array.isArray(res.data.user_data)) {
          this.allUsers = res.data.user_data;
          this.filteredUsers = [...this.allUsers];
        } else {
          console.warn('Unexpected user data format:', res);
          this.allUsers = [];
          this.filteredUsers = [];
        }
      },
      error: (err) => console.error('Error fetching users', err)
    });
  }

  loadHierarchy(userId: number) {
    this.ourteamService.getOrgStructure(userId).subscribe({
      next: (res) => {
        if (res.status === 'Success' && res.data) {
          this.orgData = res.data;
        }
      },
      error: (err) => console.error('Error loading hierarchy', err)
    });
  }

  saveHierarchy() {
    if (!this.userId) return;
    const payload = {
      admin_user_id: this.userId,
      structure_data: this.orgData
    };

    this.ourteamService.saveOrgStructure(payload).subscribe({
      next: (res) => {
      },
      error: (err) => {
        console.error('Error saving hierarchy', err);
      }
    });
  }

  getInitial(name: string): string {
    return name ? name.charAt(0).toUpperCase() : '';
  }

  getAvatarColor(name: string): string {
    const colors = [
      '#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5',
      '#2196F3', '#03A9F4', '#00BCD4', '#009688', '#4CAF50',
      '#8BC34A', '#CDDC39', '#FFC107', '#FF9800', '#FF5722'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash % colors.length);
    return colors[index];
  }

  selectedUsers: any[] = [];

  addedUserIds: Set<string | number> = new Set();

  onExpandClick(event: Event, node: any) {
    event.stopPropagation();
    this.currentNode = node;
    this.filteredUsers = [...(this.allUsers || [])];
    this.selectedUsers = [];
    this.addedUserIds.clear();
    this.collectAddedUserIds(this.orgData);

    this.isModalOpen = true;
  }

  collectAddedUserIds(node: any) {
    if (!node) return;
    if (node.name) this.addedUserIds.add(node.name);

    if (node.children) {
      node.children.forEach((child: any) => this.collectAddedUserIds(child));
    }
  }

  isMemberAlreadyAdded(user: any): boolean {
    const name = user.employee_details?.emp_name || user.name;
    return this.addedUserIds.has(name);
  }

  closeModal() {
    this.isModalOpen = false;
    this.currentNode = null;
    this.selectedUsers = [];
  }

  onSearch(event: any) {
    const term = event.target.value.toLowerCase();
    this.filteredUsers = this.allUsers.filter(user => {
      const details = user.employee_details || user.employeeDetails || {};
      const name = (details.emp_name || user.name || '').toLowerCase();
      const role = (details.designation || user.role || '').toLowerCase();
      return name.includes(term) || role.includes(term);
    });
  }

  isUserSelected(user: any): boolean {
    return this.selectedUsers.some(u => u.id === user.id);
  }

  toggleSelection(user: any) {
    if (this.isMemberAlreadyAdded(user)) return;

    if (this.isUserSelected(user)) {
      this.selectedUsers = this.selectedUsers.filter(u => u.id !== user.id);
    } else {
      this.selectedUsers.push(user);
    }
  }

  addSelectedMembers() {
    if (!this.currentNode || this.selectedUsers.length === 0) return;

    const count = this.selectedUsers.length;

    if (!this.currentNode.children) {
      this.currentNode.children = [];
    }

    this.selectedUsers.forEach(user => {
      const details = user.employee_details || user.employeeDetails || {};
      const name = details.emp_name || user.name;
      const title = details.designation || user.role;
      const team = details.department || user.group;
      const avatar = details.profile_photo;

      const newNode = {
        id: Date.now() + Math.random(),
        name: name,
        title: title,
        team: team,
        avatar: avatar,
        children: []
      };
      this.currentNode.children.push(newNode);
    });

    this.closeModal();
    this.saveHierarchy();
    const successMsg = this.ourTeamMessages.members_added_success ? `${count} ${this.ourTeamMessages.members_added_success}` : `${count} member(s) added successfully`;
    this.toastr.success(successMsg);
  }

  onNodeClick(node: any) {
    if (node === this.orgData) {
      return;
    }

    this.nodeToDelete = node;
    this.showDeletePopup = true;
  }

  confirmDeleteNode() {
    if (!this.nodeToDelete) return;

    if (this.deleteNode(this.orgData, this.nodeToDelete)) {
      this.saveHierarchy();
      this.toastr.success(this.ourTeamMessages.member_deleted || 'Member deleted');
      this.cancelDeleteNode();
    } else {
      this.toastr.error('Failed to delete member');
      this.cancelDeleteNode();
    }
  }

  cancelDeleteNode() {
    this.showDeletePopup = false;
    this.nodeToDelete = null;
  }

  deleteNode(parent: any, target: any): boolean {
    if (!parent.children) return false;

    const index = parent.children.indexOf(target);
    if (index > -1) {
      parent.children.splice(index, 1);
      return true;
    }

    for (const child of parent.children) {
      if (this.deleteNode(child, target)) {
        return true;
      }
    }
    return false;
  }
}
