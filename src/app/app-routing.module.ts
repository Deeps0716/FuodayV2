import { Component, NgModule } from '@angular/core';
import { RedirectCommand, RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { DualnavComponent } from './dualnav/dualnav.component';
import { ProfileComponent } from './profile/profile.component';
import { AttendanceComponent } from './attendance/attendance.component';
import { LeaveComponent } from './leave/leave.component';
import { HrComponent } from './hr/hr.component';
import { PayrollComponent } from './payroll/payroll.component';
import { PerformanceComponent } from './performance/performance.component';
import { SettingComponent } from './setting/setting.component';
import path from 'path';
import { TeamComponent } from './team/team.component';
import { OrganizationComponent } from './organization/organization.component';
import { FeedComponent } from './feed/feed.component';
import { MyzoneComponent } from './myzone/myzone.component';
import { TimetrackerComponent } from './timetracker/timetracker.component';
import { GoalComponent } from './goal/goal.component';
import { PerformsumComponent } from './performsum/performsum.component';
import { GradesComponent } from './grades/grades.component';
import { PayrollviewComponent } from './payrollview/payrollview.component';
import { OverviewComponent } from './overview/overview.component';
import { ShiftscheduleComponent } from './shiftschedule/shiftschedule.component';
import { TimetrackviewComponent } from './timetrackview/timetrackview.component';
import { AdminComponent } from './admin/admin.component';
import { AdminLoginComponent } from './admin-login/admin-login.component';
import { CompanydataComponent } from './companydata/companydata.component';
import { EmployeedataComponent } from './employeedata/employeedata.component';
import { EmployeedetailComponent } from './employeedetail/employeedetail.component';
import { WebuserComponent } from './webuser/webuser.component';
import { WebuserempComponent } from './webuseremp/webuseremp.component';
import { FeedreviewComponent } from './feedreview/feedreview.component';
import { SupportComponent } from './support/support.component';
import { AuthGuard } from './guards/auth.guard';
import { RecruiterDashboardComponent } from './atsPack/recruiter-dashboard/recruiter-dashboard.component';
import { RecruiterInterviewComponent } from './atsPack/recruiter-interview/recruiter-interview.component';
import { AtsTrackerComponent } from './atsPack/ats-tracker/ats-tracker.component';
import { RecruiterHiringComponent } from './atsPack/recruiter-hiring/recruiter-hiring.component';
import { RecruiterOnboardingComponent } from './atsPack/recruiter-onboarding/recruiter-onboarding.component';
import { RecruiterDualnavComponent } from './atsPack/recruiter-dualnav/recruiter-dualnav.component';
import { RecruiterMaindashboardComponent } from './atsPack/recruiter-maindashboard/recruiter-maindashboard.component';
import { RecruiterLogComponent } from './atsPack/recruiter-log/recruiter-log.component';
import { RecruiterCandidatesComponent } from './atsPack/recruiter-candidates/recruiter-candidates.component';
import { RecruiterTrackerComponent } from './atsPack/recruiter-tracker/recruiter-tracker.component';
import { AtsHiringComponent } from './atsPack/ats-hiring/ats-hiring.component';
import { RecruiterJobPortalComponent } from './atsPack/recruiter-job-portal/recruiter-job-portal.component';
import { RecruiterSupportComponent } from './atsPack/recruiter-support/recruiter-support.component';
import { AtsInterviewComponent } from './atsPack/ats-interview/ats-interview.component';
import { AuditComponent } from './audit/audit.component';
import { EmpAuditComponent } from './emp-audit/emp-audit.component';
import { ManagementDashboardComponent } from './management-dashboard/management-dashboard.component';
import { EvaluationComponent } from './atsPack/evaluation/evaluation.component';
import { QuestionComponent } from './atsPack/question/question.component';
import { RecruiterGuard } from './guards/recruiter.guard';
import { RecruiterTabComponent } from './atsPack/recruiter-tab/recruiter-tab.component';
// import { EmailTemplateComponent } from './atsPack/email-template/email-template.component';
import { HrAdminDashboardComponent } from './hr-admin-dashboard/hr-admin-dashboard.component';
import { AchievementsComponent } from './achievements/achievements.component';
import { ClientImgComponent } from './client-img/client-img.component';
import { AboutComponent } from './about/about.component';
import { CompanyPolicyComponent } from './company-policy/company-policy.component';
import { EventComponent } from './event/event.component';
import { FeedbackComponent } from './feedback/feedback.component';
import { HeirarchyComponent } from './heirarchy/heirarchy.component';
import { IndustriesComponent } from './industries/industries.component';
import { HolidaysComponent } from './holidays/holidays.component';
import { ProjectteamComponent } from './projectteam/projectteam.component';
import { MainserviceComponent } from './mainservice/mainservice.component';
import { TotalleaveComponent } from './totalleave/totalleave.component';
import { AdminScheduleComponent } from './admin-schedule/admin-schedule.component';
import { AssetsComponent } from './assets/assets.component';
import { ManagerComponent } from './manager/manager.component';
import { TeamleadComponent } from './teamlead/teamlead.component';
import { ForgotPasswordComponent } from './forgot-password/forgot-password.component';
import { GracetimingComponent } from './gracetiming/gracetiming.component';
import { DepartmentComponent } from './department/department.component';
import { LandingComponent } from './landingPage/landing/landing.component';
import { GeofencingComponent } from './geofencing/geofencing.component';
import { NotificationListComponent } from './notification/notification-list/notification-list.component';
import { SuperAdminLoginComponent } from './super-admin-login/super-admin-login.component';
import { SuperAdminComponent } from './super-admin/super-admin.component';
import { OurteamComponent } from './ourteam/ourteam.component';
import { ActiveSessionsComponent } from './admin/active-sessions/active-sessions.component';
import { AdminSubscriptionDashboardComponent } from './admin/admin-subscription-dashboard/admin-subscription-dashboard.component';
// import { LandingComponent } from './landing/landing.component';

const routes: Routes = [
  // Landing Page
  { path: 'landingPage', component: LandingComponent },

  //super admin
  { path: 'super-admin-login', component: SuperAdminLoginComponent },
  { path: 'super-admin', component: SuperAdminComponent },

  { path: 'login', component: LoginComponent },

  // Redirect to Admin Page
  { path: 'adminlogin', component: AdminLoginComponent },
  // { path: '', redirectTo: 'admin', pathMatch: 'full' },
  {
    path: 'admin',
    component: AdminComponent, // Main layout with top nav
    children: [
      // Default redirect for '/admin' goes to the company info section
      { path: '', redirectTo: 'company-info', pathMatch: 'full' },

      {
        path: 'company-info',
        component: CompanydataComponent, // This component provides the nested <router-outlet>
        children: [
          // Default redirect for '/admin/company-info' goes to achievements
          { path: '', redirectTo: 'achievements', pathMatch: 'full' },
          { path: 'achievements', component: AchievementsComponent },
          { path: 'clients', component: ClientImgComponent },
          { path: 'about', component: AboutComponent },
          { path: 'policy', component: CompanyPolicyComponent },
          { path: 'events', component: EventComponent },
          { path: 'ourteam', component: OurteamComponent },
          { path: 'feedback', component: FeedbackComponent },
          { path: 'hierarchy', component: HeirarchyComponent },
          { path: 'holidays', component: HolidaysComponent },
          { path: 'industries', component: IndustriesComponent },
          { path: 'projects', component: ProjectteamComponent },
          { path: 'services', component: MainserviceComponent },
          { path: 'leave', component: TotalleaveComponent },
          { path: 'schedule', component: AdminScheduleComponent },
          { path: 'assets', component: AssetsComponent },
          { path: 'grace', component: GracetimingComponent },
          { path: 'department', component: DepartmentComponent },
          { path: 'geofencing', component: GeofencingComponent },
        ],
      },

      // Top-level routes for the main outlet in AdminLayoutComponent
      { path: 'dashboard', component: AdminSubscriptionDashboardComponent },
      { path: 'employee-details', component: WebuserempComponent },
      { path: 'add-employee', component: WebuserComponent },
      { path: 'active-sessions', component: ActiveSessionsComponent },
    ],
  },
  // Redirect root path to login
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // Login route (NO dualnav layout)
  { path: 'login', component: LoginComponent },

  // forgot-password route (NO dualnav layout)
  { path: 'forgot-password', component: ForgotPasswordComponent },

  // Dualnav layout with child routes
  {
    path: '',
    component: DualnavComponent,

    children: [
      {
        path: 'dashboard',
        component: DashboardComponent,
        canActivate: [AuthGuard],
        data: { animation: 'dashboard' },
        children: [
          { path: '', redirectTo: 'myzone', pathMatch: 'full' }, // Optional default redirect
          { path: 'team', component: TeamComponent },
          { path: 'organization', component: OrganizationComponent },
          { path: 'feed', component: FeedComponent },
          { path: 'myzone', component: MyzoneComponent }, // If you're splitting main view
        ],
      },
      {
        path: 'profile',
        component: ProfileComponent,
        canActivate: [AuthGuard],
        data: { animation: 'Profile' },
      },
      {
        path: 'attendance',
        component: AttendanceComponent,
        canActivate: [AuthGuard],
        data: { animation: 'Attendance' },
      },
      {
        path: 'leave',
        component: LeaveComponent,
        canActivate: [AuthGuard],
        data: { animation: 'Leave' },
      },

      {
        path: 'timetrack',
        canActivate: [AuthGuard],
        component: TimetrackerComponent,
        data: { animation: 'Time Tracker' },
        children: [
          { path: '', redirectTo: 'timetrackview', pathMatch: 'full' },
          { path: 'shift', component: ShiftscheduleComponent },
          { path: 'timetrackview', component: TimetrackviewComponent },
        ],
      },

      {
        path: 'hr',
        canActivate: [AuthGuard],
        component: TimetrackerComponent,
        data: { animation: 'Hr', requiredAccess: ['hr'] },
        children: [
          { path: '', redirectTo: 'hrview', pathMatch: 'full' },
          { path: 'hr-admindashboard', component: HrAdminDashboardComponent },
          { path: 'hrview', component: HrComponent },
        ],
      },
      {
        path: 'teamlead',
        component: TeamleadComponent,
        canActivate: [AuthGuard],
        data: { animation: 'teamlead', requiredAccess: ['tl'] },
      },
      {
        path: 'manager',
        component: ManagerComponent,
        canActivate: [AuthGuard],
        data: { animation: 'manager', requiredAccess: ['manager'] },
      },
      {
        path: 'managementDashboard',
        component: ManagementDashboardComponent,
        canActivate: [AuthGuard],
        data: { animation: 'Hr', requiredAccess: ['management'] },
      },
      {
        path: 'payroll',
        component: PayrollComponent,
        canActivate: [AuthGuard],
        data: { animation: 'Payroll' },

        children: [
          { path: '', redirectTo: 'payrollview', pathMatch: 'full' },
          { path: 'overview', component: OverviewComponent },
          { path: 'payrollview', component: PayrollviewComponent },
        ],
      },
      {
        path: 'performance',
        component: PerformanceComponent,
        data: { animation: 'Performance' },
        canActivate: [AuthGuard],
        children: [
          { path: '', redirectTo: 'performancesum', pathMatch: 'full' }, // Optional default redirect
          { path: 'goal', component: GoalComponent },
          { path: 'feedreview', component: FeedreviewComponent },
          { path: 'grades', component: GradesComponent },
          { path: 'audit', component: AuditComponent },
          { path: 'empaudit', component: EmpAuditComponent },
          { path: 'performancesum', component: PerformsumComponent },
        ],
      },
      {
        path: 'setting',
        component: SettingComponent,
        canActivate: [AuthGuard],
        data: { animation: 'Setting' },
      },
      {
        path: 'support',
        component: SupportComponent,
        canActivate: [AuthGuard],
        data: { animation: 'Support' },
      },
      { path: 'notifications', component: NotificationListComponent, canActivate: [AuthGuard] }

      // Add more child routes here
    ],
  },

  // Dualnav Recruiter layout with child routes
  {
    path: '',
    component: RecruiterDualnavComponent,

    children: [
      {
        path: 'recruiter-dashboard',
        component: RecruiterDashboardComponent,
        canActivate: [RecruiterGuard],
        data: { animation: 'recruiter-dashboard' },
        children: [
          { path: '', redirectTo: 'main', pathMatch: 'full' }, // Optional default redirect
          { path: 'log', component: RecruiterLogComponent },
          { path: 'main', component: RecruiterMaindashboardComponent }, // If you're splitting main view
        ],
      },
      {
        path: 'candidate',
        component: RecruiterCandidatesComponent,
        canActivate: [RecruiterGuard],
        data: { animation: 'Candidate' },
      },
      {
        path: 'tracker',
        canActivate: [RecruiterGuard],
        component: RecruiterTrackerComponent,
        data: { animation: 'Tracker' },
        children: [
          { path: '', redirectTo: 'atstracker', pathMatch: 'full' },
          { path: 'interview', component: AtsInterviewComponent },
          { path: 'atstracker', component: AtsTrackerComponent },
        ],
      },
      {
        path: 'hiring',
        canActivate: [RecruiterGuard],
        component: RecruiterHiringComponent,
        data: { animation: 'Hiring' },
        children: [
          { path: '', redirectTo: 'atshiring', pathMatch: 'full' },
          { path: 'atsonboarding', component: RecruiterOnboardingComponent },
          { path: 'atshiring', component: AtsHiringComponent },
        ],
      },
      {
        path: 'jobportal',
        component: RecruiterJobPortalComponent,
        canActivate: [RecruiterGuard],
        data: { animation: 'Jobportal' },
      },
      { path: 'adminTab', component: RecruiterTabComponent, canActivate: [RecruiterGuard], data: { animation: 'AdminTab', requiredAccess: ['admin recruiter'] } },
      // { path: 'emailTab', component: EmailTemplateComponent,canActivate: [RecruiterGuard], data: { animation: 'EmailTab' }},
      {
        path: 'atssupport',
        component: RecruiterSupportComponent,
        canActivate: [RecruiterGuard],
        data: { animation: 'Atssupport' },
      },
      {
        path: 'evaluation',
        component: EvaluationComponent,
        canActivate: [RecruiterGuard],
      },
      {
        path: 'question',
        component: QuestionComponent,
        canActivate: [RecruiterGuard],
      },
      // Add more child routes here
    ],
  },

  // Wildcard route must come last
  { path: '**', redirectTo: 'login' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule { }
