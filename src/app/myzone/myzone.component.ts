import {
  Component,
  OnInit,
  OnDestroy,
  Inject,
  PLATFORM_ID,
  ViewChild,
  ElementRef,
} from '@angular/core';
import { isPlatformBrowser, PlatformLocation } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AttendanceService } from '../servicesFiles/attendance.service';
import { Router } from '@angular/router';
import { EventService } from '../servicesFiles/event.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { environment } from '../envirnomentFile/envirnoment';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-myzone',
  standalone: false,
  templateUrl: './myzone.component.html',
  styleUrls: ['./myzone.component.scss'],
})
export class MyzoneComponent implements OnInit, OnDestroy {
  // This property will now be controlled automatically by the LoadingService
  @ViewChild('wallBadgeSlider') wallBadgeSlider!: ElementRef;
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private http: HttpClient,
    private platformLocation: PlatformLocation,
    private attendanceService: AttendanceService,
    private eventService: EventService,
    private router: Router,
    private loadingService: LoadingService,
    // --- Injected FormBuilder service ---
    private fb: FormBuilder,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService // Inject GlobalMessageService
  ) { }

  // Announcement properties
  announcements: any[] = [];
  myZoneMessages: any = {};
  selectedType: string = 'Announcement'; // default tab
  isOnBreak: boolean = false;
  lastBreak: any = null;
  breakCount: number = 0;
  lastBreakLabel: string = '';
  totalBreakSeconds: number = 0;

  // User properties
  userId!: number; // This property holds the web_user_id (user.id)
  webUserId!: number;
  userName!: string;
  profilePhoto!: string | null;
  styleName: string = '';
  backgroundStyle: string = '';
  isHovered = false;
  isLoggedIn = false;
  checkinTime: string = '';
  overallCheckData: any[] = [];

  // Popup flags
  showAnnouncePopup = false;
  showCelebrationPopup = false;
  showOperationsPopup = false;
  isModalOpen = false;
  isRecognitionPopupOpen = false;

  // GEO UI props
  geoStatus: string = 'unknown'; // 'onsite' | 'remote' | 'unknown'
  geoDistance: number | null = null; // meters
  geoOffice: string | null = null;

  // FormGroup for the recognition modal form
  recognitionForm!: FormGroup;

  // Property to store loaded recognition badges for display
  displayBadges: any[] = [];

  // ViewChild for badge slider
  @ViewChild('badgeSlider') badgeSlider!: ElementRef;

  // Individual badge editing properties
  isEditBadgeModalOpen = false;
  selectedBadge: any = null;
  editingBadge: any = null;
  editBadgeForm!: FormGroup;
  editBadgeTitle: string = '';
  editBadgeCount: number = 1;
  newImagePreview: string | null = null;
  imagePreviewUrl: string | null = null;
  showDeleteConfirmation = false;
  showLogoutPopup = false;
  selectedEditImage: File | null = null;

  // Tab properties
  activeSideTab: string = 'general';
  activeTopTab: string = 'activities';

  // Time properties
  loginTime: string | null = null;
  logoutTime: string | null = null;
  totalHours: string | null = null;
  displayLoginTime: string = '--:--';
  displayLogoutTime: string = '--:--';

  // Timer display
  hours: string = '00';
  minutes: string = '00';
  seconds: string = '00';

  // Private timer properties
  private clockInterval: any;
  private autoLogoutInterval: any;
  private timeoutCheckInterval: any;
  private loginTimestamp: number | null = null;
  private firstLoginTimestamp: number | null = null;
  private isBrowser: boolean = false;
  private elapsedSeconds: number = 0;
  private autoLogoutEnabled = false;
  private readonly FIXED_LOGOUT_TIME = this.getTodayAt1159PM();

  private storageEventListener: ((event: StorageEvent) => void) | null = null;
  private beforeUnloadListener: ((event: BeforeUnloadEvent) => void) | null =
    null;
  private visibilityChangeListener: (() => void) | null = null;

  private getTodayAt1159PM(): number {
    const today = new Date();
    today.setHours(23, 59, 0, 0);
    return today.getTime();
  }

  // --- NEW HELPER: CONVERT 24H TO 12H ---
  private formatTo12Hour(timeString: string | null | undefined): string {
    if (!timeString || timeString === '--:--') return '--:--';

    // If already has AM/PM, return as is
    if (timeString.match(/AM|PM/i)) {
      return timeString;
    }

    // Try to parse "HH:mm" or "HH:mm:ss"
    const parts = timeString.split(':');
    if (parts.length < 2) return timeString; // Fallback if format is weird

    let hours = parseInt(parts[0], 10);
    const minutes = parseInt(parts[1], 10);

    if (isNaN(hours) || isNaN(minutes)) return timeString;

    const suffix = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'

    // Use existing helper to pad zero
    const minStr = this.formatTime(minutes);

    return `${this.formatTime(hours)}:${minStr} ${suffix}`;
  }
  // -------------------------------------

  ngOnInit() {
    this.loadingSubscription = this.loadingService.loading$.subscribe(
      (isLoading) => {
        this.isLoading = isLoading;
      }
    );

    // Subscribe to global messages so we have them ready
    this.globalMessageService.messages$.subscribe(msgs => {
      this.myZoneMessages = msgs.myzone || {};
    });

    this.isBrowser = isPlatformBrowser(this.platformId);

    if (!this.isBrowser) return;

    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.userId = user.id;
      this.webUserId = user.admin_user_id;
      this.userName = user.name;
      this.profilePhoto = user.profile_photo;
      this.styleName = user.admin_user?.company_word || '';
      this.backgroundStyle =
        this.styleName === 'ar'
          ? 'url("/assets/images/fuoday/bg/welbg-areg.png")'
          : 'url("/assets/images/fuoday/bg/welbg.png")';
      this.loadAnnouncements('Announcement');
      // this.loadMyZoneMessages(); // Removed local call
      this.loadBadgesForDisplay();
    }
    // ... rest of ngOnInit


    // --- RESTORE GEO STATUS ---
    const storedGeoStatus = localStorage.getItem('geoStatus');
    const storedGeoDistance = localStorage.getItem('geoDistance');
    const storedGeoOffice = localStorage.getItem('geoOffice');

    if (storedGeoStatus) this.geoStatus = storedGeoStatus;
    if (storedGeoDistance) this.geoDistance = parseFloat(storedGeoDistance);
    if (storedGeoOffice) this.geoOffice = storedGeoOffice;
    // -------------------------

    this.checkForExpiredSessions();

    const storedTimestamp = localStorage.getItem('loginTimestamp');
    const storedFirstLoginTimestamp = localStorage.getItem(
      'firstLoginTimestamp'
    );
    const storedLoginStatus = localStorage.getItem('isLoggedIn');
    const storedFirstLoginDisplayTime = localStorage.getItem(
      'firstLoginDisplayTime'
    );
    const now = Date.now();

    if (
      storedTimestamp &&
      storedLoginStatus === 'true' &&
      this.isCurrentSessionValid(parseInt(storedTimestamp))
    ) {
      this.loginTimestamp = parseInt(storedTimestamp);
      this.firstLoginTimestamp = storedFirstLoginTimestamp
        ? parseInt(storedFirstLoginTimestamp)
        : this.loginTimestamp;
      this.isLoggedIn = true;

      if (
        storedFirstLoginTimestamp &&
        storedFirstLoginDisplayTime &&
        this.isSameDay(parseInt(storedFirstLoginTimestamp), now)
      ) {
        // Ensure stored time is displayed nicely
        this.displayLoginTime = this.formatTo12Hour(
          storedFirstLoginDisplayTime
        );
      } else {
        const storedDisplayTime = localStorage.getItem('displayLoginTime');
        this.displayLoginTime = this.formatTo12Hour(storedDisplayTime) || '--:--';
      }

      if (this.firstLoginTimestamp) {
        this.elapsedSeconds = Math.floor(
          (now - this.firstLoginTimestamp) / 1000
        );
      }

      this.startPersistentTimer();
      this.startTimeoutMonitoring();

      this.checkTodaysBreakStatus();
    } else {
      this.displayLoginTime = '--:--';
      this.displayLogoutTime = '--:--';
    }

    if (this.userId) {
      this.attendanceService.getTodayAttendance(this.userId).subscribe({
        next: (res: any) => {
          this.overallCheckData = res.data || [];

          // --- GEO STATUS FROM API ---
          if (res.geo_status) {
            this.geoStatus = res.geo_status;
            localStorage.setItem('geoStatus', this.geoStatus);
          }
          if (res.geo_distance !== undefined && res.geo_distance !== null) {
            this.geoDistance = res.geo_distance;
            localStorage.setItem('geoDistance', res.geo_distance.toString());
          }
          if (res.geo_office) {
            this.geoOffice = res.geo_office;
            localStorage.setItem('geoOffice', res.geo_office);
          }
          // --------------------------

          const now = Date.now();

          if (res?.checkin && !this.hasValidCheckout(res.checkout)) {
            const checkinTimestamp = this.parseBackendTimeToTimestamp(
              res.checkin
            );

            if (checkinTimestamp) {
              if (this.isCurrentSessionValid(checkinTimestamp)) {
                if (!this.isLoggedIn) {
                  this.isLoggedIn = true;
                  // Force 12h format
                  this.checkinTime = this.formatTo12Hour(res.checkin);

                  const storedFirstLogin = localStorage.getItem(
                    'firstLoginTimestamp'
                  );
                  const storedFirstLoginDisplayTime = localStorage.getItem(
                    'firstLoginDisplayTime'
                  );

                  if (
                    storedFirstLogin &&
                    this.isSameDay(parseInt(storedFirstLogin), now)
                  ) {
                    this.firstLoginTimestamp = parseInt(storedFirstLogin);
                    // Ensure existing display time is 12h
                    this.displayLoginTime = this.formatTo12Hour(
                      storedFirstLoginDisplayTime || res.checkin
                    );
                  } else {
                    this.firstLoginTimestamp = checkinTimestamp;
                    // Force 12h format for display
                    this.displayLoginTime = this.formatTo12Hour(res.checkin);

                    localStorage.setItem(
                      'firstLoginTimestamp',
                      this.firstLoginTimestamp.toString()
                    );
                    localStorage.setItem(
                      'firstLoginDisplayTime',
                      this.displayLoginTime
                    );
                  }

                  this.loginTimestamp = checkinTimestamp;
                  localStorage.setItem(
                    'loginTimestamp',
                    this.loginTimestamp.toString()
                  );
                  localStorage.setItem('isLoggedIn', 'true');
                  localStorage.setItem(
                    'displayLoginTime',
                    this.displayLoginTime
                  );

                  this.elapsedSeconds = Math.floor(
                    (now - this.firstLoginTimestamp) / 1000
                  );
                  this.startPersistentTimer();
                  this.startTimeoutMonitoring();
                  this.checkTodaysBreakStatus();
                }
              } else {
                if (this.isLoggedIn) {
                  this.handleExpiredSession();
                }
              }
            } else {
              console.warn('Could not parse backend checkin time:', res.checkin);
              if (!this.isLoggedIn) {
              }
            }
          } else if (this.hasValidCheckout(res?.checkout)) {
            if (this.isLoggedIn) {
              this.clearLoginState();
            }
            this.displayLogoutTime = this.formatTo12Hour(res.checkout);
          } else {
            const storedTimestamp = localStorage.getItem('loginTimestamp');
            const storedLoginStatus = localStorage.getItem('isLoggedIn');

            if (storedTimestamp && storedLoginStatus === 'true') {
              if (this.isLoggedIn) {
                this.clearLoginState();
              }
            }
          }
        },
        error: (err) => {
          console.error('Error fetching today attendance:', err);
        },
      });
    }

    this.setupStorageSync();
    this.setupPageVisibilityHandlers();

    history.pushState(null, '', location.href);
    this.platformLocation.onPopState(() => {
      history.pushState(null, '', location.href);
    });

    this.recognitionForm = this.fb.group({
      badges: this.fb.array([]),
    });

    this.editBadgeForm = this.fb.group({
      title: ['', Validators.required],
      description: ['', Validators.required],
      count: [1, [Validators.required, Validators.min(1)]],
      image: [null],
    });
  }

  // Recognition

  openRecognitionPopup(badge: any): void {
    this.selectedBadge = badge;
    this.isRecognitionPopupOpen = true;
  }

  closeRecognitionPopup(): void {
    this.isRecognitionPopupOpen = false;
    this.selectedBadge = null;
  }

  // Add these methods inside your MyzoneComponent class
  private checkTodaysBreakStatus(): void {
    if (!this.userId) return;

    this.attendanceService.getBreaksByAttendance(this.userId).subscribe({
      next: (res: any) => {
        if (res.data && res.data.length > 0) {
          const today = new Date();

          const todaysBreaks = res.data.filter((b: any) => {
            if (!b.date) return false;
            const breakDate = new Date(b.date);
            return (
              breakDate.getFullYear() === today.getFullYear() &&
              breakDate.getMonth() === today.getMonth() &&
              breakDate.getDate() === today.getDate()
            );
          });

          this.breakCount = todaysBreaks.length;

          // Calculate total duration
          this.totalBreakSeconds = todaysBreaks.reduce((sum: number, b: any) => {
            if (b.break_out && b.break_in) {
              const start = this.parseBackendTimeToTimestamp(b.break_out) || 0;
              const end = this.parseBackendTimeToTimestamp(b.break_in) || 0;
              if (start && end) {
                return sum + Math.floor((end - start) / 1000);
              }
            }
            return sum;
          }, 0);

          if (this.breakCount > 0) {
            switch (this.breakCount) {
              case 1:
                this.lastBreakLabel = 'First Break:';
                break;
              case 2:
                this.lastBreakLabel = 'Second Break:';
                break;
              case 3:
                this.lastBreakLabel = 'Last Break:';
                break;
              default:
                this.lastBreakLabel = `Break ${this.breakCount}:`;
                break;
            }

            this.lastBreak = todaysBreaks.reduce(
              (latest: any, current: any) => {
                const latestTimestamp = this.parseBackendTimeToTimestamp(
                  latest.break_out
                );
                const currentTimestamp = this.parseBackendTimeToTimestamp(
                  current.break_out
                );
                return currentTimestamp &&
                  latestTimestamp &&
                  currentTimestamp > latestTimestamp
                  ? current
                  : latest;
              }
            );

            this.isOnBreak = this.lastBreak.break_in === null;
          } else {
            // If no breaks today, reset everything
            this.isOnBreak = false;
            this.lastBreak = null;
            this.breakCount = 0;
            this.lastBreakLabel = '';
            // totalBreakSeconds remains 0 from reduce
          }
        } else {
          this.isOnBreak = false;
          this.lastBreak = null;
          this.breakCount = 0;
          this.lastBreakLabel = '';
          this.totalBreakSeconds = 0;
        }
      },
      error: (err) => {
        this.isOnBreak = false;
        this.lastBreak = null;
        this.breakCount = 0;
        this.lastBreakLabel = '';
        this.totalBreakSeconds = 0;
        if (err.status !== 404) {
          console.error('Could not fetch break status:', err);
        }
      },
    });
  }

  toggleBreak(): void {
    if (!this.isLoggedIn) {
      this.toastr.warning(this.myZoneMessages.break_checkin_warning || 'You must be checked in to manage breaks.');
      return;
    }

    const payload = { web_user_id: this.userId };

    this.loadingService.show();
    this.attendanceService.addBreakTime(payload).subscribe({
      next: (res: any) => {
        this.loadingService.hide();
        this.toastr.success(res.message || this.myZoneMessages.break_update_success || 'Break status updated!');
        this.checkTodaysBreakStatus(); // Refresh status after update
      },
      error: (err) => {
        this.loadingService.hide();
        this.toastr.error(
          err.error?.message || this.myZoneMessages.break_update_failed || 'Failed to update break status.'
        );
      },
    });
  }

  ngOnDestroy() {
    if (this.isBrowser) {
      if (this.clockInterval) clearInterval(this.clockInterval);
      if (this.autoLogoutInterval) clearTimeout(this.autoLogoutInterval);
      if (this.timeoutCheckInterval) clearInterval(this.timeoutCheckInterval);
      if (this.storageEventListener)
        window.removeEventListener('storage', this.storageEventListener);
      if (this.beforeUnloadListener)
        window.removeEventListener('beforeunload', this.beforeUnloadListener);
      if (this.visibilityChangeListener)
        document.removeEventListener(
          'visibilitychange',
          this.visibilityChangeListener
        );
    }
  }

  private startTimeoutMonitoring(): void {
    if (this.timeoutCheckInterval) {
      clearInterval(this.timeoutCheckInterval);
    }
    this.timeoutCheckInterval = setInterval(() => {
      if (this.isLoggedIn) {
        const now = Date.now();
        if (now >= this.FIXED_LOGOUT_TIME) {
          this.performAutoLogout();
          return;
        }
      }
    }, 30000);
    this.scheduleAutoLogout();
  }

  private isCurrentSessionValid(timestamp: number): boolean {
    const now = Date.now();
    if (!this.isSameDay(timestamp, now)) {
      return false;
    }
    if (now >= this.FIXED_LOGOUT_TIME) {
      return false;
    }
    return true;
  }

  private getTimeUntil1159PM(): number {
    const now = Date.now();
    const timeUntil1159PM = this.FIXED_LOGOUT_TIME - now;
    return timeUntil1159PM > 0 ? timeUntil1159PM : 0;
  }

  private checkForExpiredSessions(): void {
    const storedTimestamp = localStorage.getItem('loginTimestamp');
    const storedLoginStatus = localStorage.getItem('isLoggedIn');
    if (storedTimestamp && storedLoginStatus === 'true') {
      const sessionStartTime = parseInt(storedTimestamp);
      if (!this.isCurrentSessionValid(sessionStartTime)) {
        this.clearAllSessionData();
      }
    }
  }

  private clearAllSessionData(): void {
    localStorage.removeItem('loginTimestamp');
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('displayLoginTime');
    localStorage.removeItem('firstLoginTimestamp');
    localStorage.removeItem('firstLoginDisplayTime');
    localStorage.removeItem('lastActiveTime');

    // --- CLEAR GEO DATA ---
    localStorage.removeItem('geoStatus');
    localStorage.removeItem('geoDistance');
    localStorage.removeItem('geoOffice');
    // ----------------------

    this.isLoggedIn = false;
    this.loginTimestamp = null;
    this.firstLoginTimestamp = null;
    this.displayLoginTime = '--:--';
    this.displayLogoutTime = '--:--';
    this.resetTimerDisplay();
  }

  private handleExpiredSession(): void {
    localStorage.setItem('lastAutoLogout', Date.now().toString());
    const logoutTime = new Date();
    logoutTime.setHours(23, 59, 0, 0);
    const checkoutTimeString = logoutTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const payload = {
      web_user_id: this.userId,
      checkout: checkoutTimeString,
      timeout: true,
      reason: '11:59 PM auto-logout',
    };
    this.attendanceService.updateAttendance(payload).subscribe({
      next: (res: any) => {
        // Force 12h format
        this.displayLogoutTime =
          this.formatTo12Hour(res?.data?.checkout_time) || checkoutTimeString;
      },
      error: (err) => {
        console.error('Error logging out expired session:', err);
        this.displayLogoutTime = checkoutTimeString;
      },
    });
    this.clearAllSessionData();
  }

  private setupPageVisibilityHandlers(): void {
    if (!this.isBrowser) return;
    this.visibilityChangeListener = () => {
      if (document.visibilityState === 'visible') {
        this.checkSessionOnPageVisible();
      } else {
        if (this.isLoggedIn) {
          localStorage.setItem('lastActiveTime', Date.now().toString());
        }
      }
    };
    document.addEventListener(
      'visibilitychange',
      this.visibilityChangeListener
    );
    this.beforeUnloadListener = (event: BeforeUnloadEvent) => {
      if (this.isLoggedIn) {
        localStorage.setItem('lastActiveTime', Date.now().toString());
        if (this.loginTimestamp) {
          localStorage.setItem(
            'loginTimestamp',
            this.loginTimestamp.toString()
          );
        }
        if (this.firstLoginTimestamp) {
          localStorage.setItem(
            'firstLoginTimestamp',
            this.firstLoginTimestamp.toString()
          );
        }
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('displayLoginTime', this.displayLoginTime);
      }
    };
    window.addEventListener('beforeunload', this.beforeUnloadListener);
  }

  private checkSessionOnPageVisible(): void {
    if (!this.isLoggedIn) return;
    if (
      this.loginTimestamp &&
      !this.isCurrentSessionValid(this.loginTimestamp)
    ) {
      this.handleExpiredSession();
      return;
    }
    if (!this.timeoutCheckInterval) {
      this.startTimeoutMonitoring();
    }
  }

  loadAnnouncements(type: string): void {
    this.selectedType = type;
    this.eventService.getAnnouncements(this.userId, type).subscribe({
      next: (res: any) => {
        this.announcements = res.data || [];
      },
      error: (err: any) => {
        console.error('Error loading announcements', err);
      },
    });
  }

  loadMyZoneMessages(): void {
    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });
    this.http.get(`${environment.apiUrl}/hrms/home/myzone-messages`, { headers }).subscribe({
      next: (res: any) => {
        if (res.status === 'Success') {
          this.myZoneMessages = res.data;
        }
      },
      error: (err) => {
        console.error('Error loading MyZone messages:', err);
      }
    });
  }

  openAnnouncePopup() {
    this.showAnnouncePopup = true;
  }
  closeAnnouncePopup() {
    this.showAnnouncePopup = false;
  }
  openCelebrationPopup() {
    this.showCelebrationPopup = true;
  }
  closeCelebrationPopup() {
    this.showCelebrationPopup = false;
  }
  openOperationsPopup() {
    this.showOperationsPopup = true;
  }
  closeOperationsPopup() {
    this.showOperationsPopup = false;
  }

  goToAuditForm() {
    this.closeAnnouncePopup();
    this.router.navigate(['/performance/audit']);
  }

  private isSameDay(timestamp1: number, timestamp2: number): boolean {
    const date1 = new Date(timestamp1);
    const date2 = new Date(timestamp2);
    return date1.toDateString() === date2.toDateString();
  }

  // ======================
  //   GEOLOCATION FUNCTION
  // ======================
  private getCurrentLocation(): Promise<{
    lat: number;
    lng: number;
    accuracy: number;
  }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        return reject('Geolocation not supported');
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!pos.coords.latitude || !pos.coords.longitude) {
            reject('Invalid coordinates');
            return;
          }

          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy),
          });
        },
        (err) => {
          console.error('Geo error:', err);
          reject(err);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    });
  }

  private getIpLocation(): Promise<{ lat: number; lng: number; accuracy: number }> {
    return new Promise((resolve, reject) => {
      fetch('https://ipapi.co/json/')
        .then((response) => response.json())
        .then((data) => {
          if (data.latitude && data.longitude) {
            const accuracy = this.calculateAccuracy(data.latitude, data.longitude);
            resolve({
              lat: data.latitude,
              lng: data.longitude,
              accuracy: accuracy,
            });
          } else {
            reject('Invalid IP location data');
          }
        })
        .catch((err) => reject(err));
    });
  }

  private calculateAccuracy(lat: number, lng: number): number {
    // Estimate accuracy based on decimal precision
    const latStr = lat.toString();
    const lngStr = lng.toString();
    const latDecimals = latStr.includes('.') ? latStr.split('.')[1].length : 0;
    const lngDecimals = lngStr.includes('.') ? lngStr.split('.')[1].length : 0;
    const minDecimals = Math.min(latDecimals, lngDecimals);

    // 1 deg ≈ 111km
    // 0.1 deg ≈ 11.1km
    // 0.01 deg ≈ 1.11km
    // 0.001 deg ≈ 111m
    // 0.0001 deg ≈ 11.1m

    if (minDecimals >= 4) return 20;    // High precision (~10-20m)
    if (minDecimals === 3) return 150;  // Medium precision (~100-150m)
    if (minDecimals <= 2) return 1000;  // Low precision (~1km+)
    return 1000;
  }

  handleMainAction() {
    if (!this.isLoggedIn) {
      const now = Date.now();
      if (now >= this.FIXED_LOGOUT_TIME) {
        return;
      }
      this.loadingService.show();
      const payload = {
        web_user_id: this.userId,
      };
      this.attendanceService.getTodayAttendance(this.userId).subscribe({
        next: (attendanceRes: any) => {
          this.loadingService.hide();
          if (attendanceRes?.checkin && !attendanceRes.checkout) {
            const checkinTimestamp = this.parseBackendTimeToTimestamp(
              attendanceRes.checkin
            );
            const now = Date.now();
            if (
              checkinTimestamp &&
              this.isCurrentSessionValid(checkinTimestamp)
            ) {
              this.isLoggedIn = true;
              // Force 12h format
              this.checkinTime = this.formatTo12Hour(attendanceRes.checkin);

              const storedFirstLogin = localStorage.getItem(
                'firstLoginTimestamp'
              );
              const storedFirstLoginDisplayTime = localStorage.getItem(
                'firstLoginDisplayTime'
              );
              if (
                storedFirstLogin &&
                this.isSameDay(parseInt(storedFirstLogin), now)
              ) {
                this.firstLoginTimestamp = parseInt(storedFirstLogin);
                this.displayLoginTime = this.formatTo12Hour(
                  storedFirstLoginDisplayTime || attendanceRes.checkin
                );
              } else {
                this.firstLoginTimestamp = checkinTimestamp;
                this.displayLoginTime = this.formatTo12Hour(
                  attendanceRes.checkin
                );
                localStorage.setItem(
                  'firstLoginTimestamp',
                  this.firstLoginTimestamp.toString()
                );
                localStorage.setItem(
                  'firstLoginDisplayTime',
                  this.displayLoginTime
                );
              }
              this.loginTimestamp = checkinTimestamp;
              localStorage.setItem(
                'loginTimestamp',
                this.loginTimestamp.toString()
              );
              localStorage.setItem('isLoggedIn', 'true');
              localStorage.setItem('displayLoginTime', this.displayLoginTime);
              this.elapsedSeconds = Math.floor(
                (now - this.firstLoginTimestamp) / 1000
              );
              this.resetTimerDisplay();
              this.totalHours = null;
              this.logoutTime = null;
              this.displayLogoutTime = '--:--';
              this.startPersistentTimer();
              this.startTimeoutMonitoring();
              this.checkTodaysBreakStatus();
            } else {
              this.handleInvalidSession(payload);
            }
          } else {
            this.createNewSession(payload);
          }
        },
        error: (err) => {
          this.loadingService.hide();
          this.createNewSession(payload);
        },
      });
    } else {
      // Logic for Logged In User: Just Toggle Break
      // "first login means take has a check time and next will break consider like that"
      this.toggleBreak();
    }
  }

  logout() {
    if (!this.isLoggedIn) return;
    this.openLogoutPopup();
  }

  openLogoutPopup() {
    this.showLogoutPopup = true;
  }

  closeLogoutPopup() {
    this.showLogoutPopup = false;
  }

  confirmLogout() {
    this.closeLogoutPopup();
    this.performLogout(false);
  }

  private async createNewSession(payload: any): Promise<void> {
    const now = Date.now();
    if (now >= this.FIXED_LOGOUT_TIME) return;

    this.loadingService.show();

    try {
      const location = await this.getCurrentLocation();

      // --- GEOFENCING CHECK ---
      const officeLat = parseFloat(localStorage.getItem('officeLat') || '0');
      const officeLng = parseFloat(localStorage.getItem('officeLng') || '0');
      const officeRadius = parseFloat(localStorage.getItem('officeRadius') || '100');

      if (officeLat && officeLng) {
        const distance = this.calculateDistance(
          location.lat,
          location.lng,
          officeLat,
          officeLng
        );

        console.log(`📍 DISTANCE CHECK: ${distance}m (Allowed: ${officeRadius}m)`);

        if (distance > officeRadius) {
          this.loadingService.hide();
          const msg = this.myZoneMessages.office_distance_error
            ? this.myZoneMessages.office_distance_error
              .replace('{distance}', (distance / 1000).toFixed(2))
              .replace('{allowed}', (officeRadius / 1000).toFixed(2))
            : `You are ${(distance / 1000).toFixed(2)}km away from the office. Check-in allowed within ${(
              officeRadius / 1000
            ).toFixed(2)}km.`;
          this.toastr.error(msg);
          return; // BLOCK CHECK-IN
        }
      }
      // ------------------------

      const geoPayload = {
        web_user_id: this.userId,
        lat: location.lat,
        lng: location.lng,
        accuracy: location.accuracy,
      };

      console.log('✅ GEO PAYLOAD:', geoPayload);
      this.executeCheckIn(geoPayload);

    } catch (err) {
      console.warn('❌ GEO FAILED → TRYING IP LOCATION API', err);

      try {
        const ipLocation = await this.getIpLocation();
        console.log('✅ IP LOCATION FOUND:', ipLocation);
        this.toastr.info(this.myZoneMessages.network_location_detected || 'Location detected via Network. Verifying distance...');

        // Use the IP location as the "location" and proceed with checks
        // We need to duplicate the check logic here or refactor.
        // For minimal disruption, I will perform the check here.

        const officeLat = parseFloat(localStorage.getItem('officeLat') || '0');
        const officeLng = parseFloat(localStorage.getItem('officeLng') || '0');
        const officeRadius = parseFloat(localStorage.getItem('officeRadius') || '100');

        if (officeLat && officeLng) {
          const distance = this.calculateDistance(
            ipLocation.lat,
            ipLocation.lng,
            officeLat,
            officeLng
          );
          console.log(`📍 IP DISTANCE CHECK: ${distance}m (Allowed: ${officeRadius}m)`);

          if (distance > officeRadius) {
            // If IP location is too far, we might want to fall back to the "Training/Office" hack
            // OR blindly block.
            // Given the user wants to *fix* the issue, preventing check-in due to bad IP remote location might be undesirable if they are actually in the office but GPS failed.
            // But the user asked to "use some api to detect location".
            // Let's use the found location.
            this.loadingService.hide();
            const msg = this.myZoneMessages.network_distance_error
              ? this.myZoneMessages.network_distance_error
                .replace('{distance}', (distance / 1000).toFixed(2))
                .replace('{allowed}', (officeRadius / 1000).toFixed(2))
              : `Network Location is ${(distance / 1000).toFixed(2)}km away. Allowed: ${(
                officeRadius / 1000
              ).toFixed(2)}km.`;
            this.toastr.error(msg);

            // OPTIONAL: Fallback to Office Location Hack if this fails?
            // Let's stick to true detection first as requested.
            return;
          }
        }

        const geoPayload = {
          web_user_id: this.userId,
          lat: ipLocation.lat,
          lng: ipLocation.lng,
          accuracy: ipLocation.accuracy,
        };
        this.executeCheckIn(geoPayload);
        return;

      } catch (ipError) {
        console.warn('❌ IP GEO FAILED', ipError);
      }

      console.warn('❌ ALL GEO FAILED → CHECKING LOCAL STORAGE');

      let officeLat = parseFloat(localStorage.getItem('officeLat') || '0');
      let officeLng = parseFloat(localStorage.getItem('officeLng') || '0');

      // Fallback: Check userData if keys are missing or zero
      if (officeLat === 0 || officeLng === 0 || isNaN(officeLat) || isNaN(officeLng)) {
        try {
          const userData = JSON.parse(localStorage.getItem('userData') || '{}');
          if (userData.admin_user?.latitude && userData.admin_user?.longitude) {
            officeLat = parseFloat(userData.admin_user.latitude);
            officeLng = parseFloat(userData.admin_user.longitude);
          } else if (userData.adminUser?.latitude && userData.adminUser?.longitude) {
            officeLat = parseFloat(userData.adminUser.latitude);
            officeLng = parseFloat(userData.adminUser.longitude);
          }
        } catch (e) {
          console.error('Error parsing userData for location', e);
        }
      }

      console.log('🎯 Final office coordinates:', { officeLat, officeLng });
      console.log('🔍 Condition checks:', {
        hasOfficeLat: !!officeLat,
        hasOfficeLng: !!officeLng,
        isLatValid: !isNaN(officeLat),
        isLngValid: !isNaN(officeLng),
        typeOfLat: typeof officeLat,
        typeOfLng: typeof officeLng
      });

      if (officeLat !== 0 && officeLng !== 0 && !isNaN(officeLat) && !isNaN(officeLng)) {
        console.log('✅ Using OFFICE location for check-in');
        this.toastr.info(this.myZoneMessages.gps_weak || 'GPS signal weak. Using verified office location for check-in...');

        const payload = {
          web_user_id: this.userId,
          lat: officeLat,
          lng: officeLng,
          accuracy: 100,
        };

        this.loadingService.hide();
        this.executeCheckIn(payload, true);
      } else {
        this.toastr.info(this.myZoneMessages.location_not_detected || 'Location not detected. Checking in remotely...');

        const payload = {
          web_user_id: this.userId,
          lat: null,
          lng: null,
          accuracy: null,
        };

        this.loadingService.hide();
        this.executeCheckIn(payload, true);
      }
    }
  }

  // Haversine Formula to calculate distance in meters
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth radius in meters
    const ϕ1 = (lat1 * Math.PI) / 180;
    const ϕ2 = (lat2 * Math.PI) / 180;
    const Δϕ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δϕ / 2) * Math.sin(Δϕ / 2) +
      Math.cos(ϕ1) * Math.cos(ϕ2) *
      Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }


  private executeCheckIn(payload: any, skipLoader: boolean = false) {
    this.attendanceService.addAttendance(payload, skipLoader).subscribe({
      next: (res: any) => {
        this.loadingService.hide();
        this.toastr.success(this.myZoneMessages.checkin_success || 'Checked in successfully!');
        this.loginTimestamp = Date.now();

        // --- SAVE GEO STATUS TO LOCAL STORAGE ---
        this.geoStatus = res.data?.geo_status ?? 'unknown';
        this.geoDistance = res.data?.distance ?? null;
        this.geoOffice = res.data?.office ?? null;

        localStorage.setItem('geoStatus', this.geoStatus);

        if (this.geoDistance !== null) {
          localStorage.setItem('geoDistance', this.geoDistance!.toString());
        }
        if (this.geoOffice !== null) {
          localStorage.setItem('geoOffice', this.geoOffice!);
        }
        // ----------------------------------------

        const now = Date.now();
        const displayTime = new Date(this.loginTimestamp).toLocaleTimeString(
          [],
          {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }
        );

        this.loginTime = displayTime;
        // Ensure checkinTime from backend is 12h
        this.checkinTime =
          this.formatTo12Hour(res.data?.checkin_time) || displayTime;

        const storedFirstLogin = localStorage.getItem('firstLoginTimestamp');
        const storedFirstLoginDisplayTime = localStorage.getItem(
          'firstLoginDisplayTime'
        );

        if (
          storedFirstLogin &&
          this.isSameDay(parseInt(storedFirstLogin), now)
        ) {
          this.firstLoginTimestamp = parseInt(storedFirstLogin);
          this.displayLoginTime = this.formatTo12Hour(
            storedFirstLoginDisplayTime || this.checkinTime
          );
        } else {
          this.firstLoginTimestamp = this.loginTimestamp;
          this.displayLoginTime = this.checkinTime;

          localStorage.setItem(
            'firstLoginTimestamp',
            this.firstLoginTimestamp.toString()
          );
          localStorage.setItem(
            'firstLoginDisplayTime',
            this.displayLoginTime
          );
        }

        localStorage.setItem(
          'loginTimestamp',
          this.loginTimestamp.toString()
        );
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('displayLoginTime', this.displayLoginTime);

        this.elapsedSeconds = Math.floor(
          (now - this.firstLoginTimestamp) / 1000
        );

        this.resetTimerDisplay();
        this.isLoggedIn = true;
        this.totalHours = null;
        this.logoutTime = null;
        this.displayLogoutTime = '--:--';

        this.startPersistentTimer();
        this.startTimeoutMonitoring();
        this.checkTodaysBreakStatus();
      },
      error: (err) => {
        this.loadingService.hide();
        console.error('Check-in failed:', err);
        this.toastr.error(err.error?.message || this.myZoneMessages.checkin_failed || 'Check-in failed. Please try again.');
        this.displayLoginTime = '--:--';
      },
    });
  }

  private handleInvalidSession(payload: any): void {
    this.attendanceService.updateAttendance(payload).subscribe({
      next: (logoutRes: any) => {
        this.createNewSession(payload);
      },
      error: (logoutErr: any) => {
        this.createNewSession(payload);
      },
    });
  }

  private hasValidCheckout(timeString: any): boolean {
    if (!timeString) return false;
    if (timeString === '--:--') return false;
    // Treat "00:00:00" as invalid/not checked out if that is the backend default
    if (timeString === '00:00:00' || timeString === '00:00') return false;
    // Check if it's a valid time string otherwise
    return true;
  }

  private parseBackendTimeToTimestamp(timeString: string): number | null {
    try {
      if (!timeString || timeString === '--:--') {
        return null;
      }

      const cleanTime = timeString.toString().trim();
      const today = new Date();

      if (cleanTime.match(/AM|PM/i)) {
        const [time, modifier] = cleanTime.split(' ');
        const [hours, minutes] = time.split(':');
        let hrs = parseInt(hours);
        const mins = parseInt(minutes);
        if (modifier.toLowerCase() === 'pm' && hrs < 12) hrs += 12;
        if (modifier.toLowerCase() === 'am' && hrs === 12) hrs = 0;
        today.setHours(hrs, mins, 0, 0);
        return today.getTime();
      }

      // Handle H:mm or HH:mm
      if (cleanTime.match(/^\d{1,2}:\d{2}$/)) {
        const [hours, minutes] = cleanTime.split(':');
        const hrs = parseInt(hours);
        const mins = parseInt(minutes);
        today.setHours(hrs, mins, 0, 0);
        return today.getTime();
      }

      // Handle H:mm:ss or HH:mm:ss (ignore microseconds/partial seconds for now)
      if (cleanTime.match(/^\d{1,2}:\d{2}:\d{2}/)) {
        const parts = cleanTime.split(':');
        const hrs = parseInt(parts[0]);
        const mins = parseInt(parts[1]);
        const secs = parseInt(parts[2]); // parseInt handles "05.000" correctly by taking "05" usually, but let's be safe
        today.setHours(hrs, mins, secs, 0);
        return today.getTime();
      }

      const parsedDate = new Date(cleanTime);
      if (!isNaN(parsedDate.getTime())) {
        return parsedDate.getTime();
      }
      return null;
    } catch (error) {
      console.warn('Error parsing time:', timeString, error);
      return null;
    }
  }

  private startPersistentTimer(): void {
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
    }
    this.updateTimerFromTimestamp();
    this.clockInterval = setInterval(() => {
      this.updateTimerFromTimestamp();
    }, 1000);
  }

  private updateTimerFromTimestamp(): void {
    if (!this.firstLoginTimestamp || !this.isLoggedIn) return;
    const now = Date.now();
    const elapsedMilliseconds = now - this.firstLoginTimestamp;
    const elapsedSeconds = Math.floor(elapsedMilliseconds / 1000);
    this.elapsedSeconds = elapsedSeconds;
    const hrs = Math.floor(elapsedSeconds / 3600);
    const mins = Math.floor((elapsedSeconds % 3600) / 60);
    const secs = elapsedSeconds % 60;
    this.hours = this.formatTime(hrs);
    this.minutes = this.formatTime(mins);
    this.seconds = this.formatTime(secs);
  }

  private scheduleAutoLogout(): void {
    if (this.autoLogoutInterval) {
      clearTimeout(this.autoLogoutInterval);
    }
    const delay = this.getTimeUntil1159PM();
    if (delay <= 0) {
      this.performAutoLogout();
      return;
    }
    this.autoLogoutEnabled = true;
    this.autoLogoutInterval = setTimeout(() => {
      if (this.isLoggedIn && this.autoLogoutEnabled) {
        this.performAutoLogout();
      }
    }, delay);
  }

  private performAutoLogout(): void {
    this.performLogout(true);
  }

  // Modified logout function to use a custom popup


  private performLogout(isAutoLogout: boolean = false): void {
    if (this.autoLogoutInterval) {
      clearTimeout(this.autoLogoutInterval);
      this.autoLogoutInterval = null;
    }
    if (this.timeoutCheckInterval) {
      clearInterval(this.timeoutCheckInterval);
      this.timeoutCheckInterval = null;
    }
    this.autoLogoutEnabled = false;
    this.loadingService.show();

    this.stopTimer();

    let logoutTimeString: string;

    if (isAutoLogout) {
      const logoutTime = new Date();
      logoutTime.setHours(23, 59, 0, 0);
      logoutTimeString = logoutTime.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } else {
      const now = new Date();
      logoutTimeString = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    }

    this.getCurrentLocation()
      .then((location) => {
        const payload: any = {
          web_user_id: this.userId,
          checkout: logoutTimeString,
          lat: location.lat,
          lng: location.lng,
          accuracy: location.accuracy,
        };

        if (isAutoLogout) {
          payload.timeout = true;
          payload.reason = '11:59 PM auto-logout';
        }

        this.sendCheckoutRequest(payload, logoutTimeString);
      })
      .catch(() => {
        const payload: any = {
          web_user_id: this.userId,
          checkout: logoutTimeString,
        };

        this.sendCheckoutRequest(payload, logoutTimeString);
      });
  }

  private sendCheckoutRequest(payload: any, logoutTimeString: string) {
    this.attendanceService.updateAttendance(payload).subscribe({
      next: (res: any) => {
        this.loadingService.hide();
        this.geoStatus = res.data?.geo_status ?? this.geoStatus;
        this.geoDistance = res.data?.distance ?? this.geoDistance;
        this.geoOffice = res.data?.office ?? this.geoOffice;
        // Force 12h format
        this.displayLogoutTime =
          this.formatTo12Hour(res?.data?.checkout_time) || logoutTimeString;

        if (this.firstLoginTimestamp) {
          const now = Date.now();
          const elapsedMilliseconds = now - this.firstLoginTimestamp;
          const elapsedSeconds = Math.floor(elapsedMilliseconds / 1000);

          const hours = Math.floor(elapsedSeconds / 3600);
          const minutes = Math.floor((elapsedSeconds % 3600) / 60);
          const seconds = elapsedSeconds % 60;

          this.totalHours = `${this.formatTime(hours)}h ${this.formatTime(
            minutes
          )}m ${this.formatTime(seconds)}s`;
        }

        this.clearCurrentSessionState();
      },
      error: () => {
        this.loadingService.hide();
        this.displayLogoutTime = logoutTimeString;
        this.clearCurrentSessionState();
      },
    });
  }

  private clearLoginState(): void {
    this.isLoggedIn = false;
    this.loginTimestamp = null;
    this.stopTimer();
    this.firstLoginTimestamp = null;
    if (this.timeoutCheckInterval) {
      clearInterval(this.timeoutCheckInterval);
      this.timeoutCheckInterval = null;
    }
    localStorage.removeItem('loginTimestamp');
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('displayLoginTime');
    localStorage.removeItem('lastActiveTime');

    // --- CLEAR GEO DATA ---
    localStorage.removeItem('geoStatus');
    localStorage.removeItem('geoDistance');
    localStorage.removeItem('geoOffice');
    // ----------------------

    this.clearFirstLoginInfo();
    this.resetTimerDisplay();
  }

  private clearCurrentSessionState(): void {
    this.isLoggedIn = false;
    this.loginTimestamp = null;
    this.stopTimer();
    if (this.timeoutCheckInterval) {
      clearInterval(this.timeoutCheckInterval);
      this.timeoutCheckInterval = null;
    }
    localStorage.removeItem('loginTimestamp');
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('lastActiveTime');

    // --- CLEAR GEO DATA ---
    localStorage.removeItem('geoStatus');
    localStorage.removeItem('geoDistance');
    localStorage.removeItem('geoOffice');
    // ----------------------
  }

  private clearFirstLoginInfo(): void {
    this.firstLoginTimestamp = null;
    localStorage.removeItem('firstLoginTimestamp');
    localStorage.removeItem('firstLoginDisplayTime');
  }

  private resetTimerDisplay(): void {
    this.hours = '00';
    this.minutes = '00';
    this.seconds = '00';
    this.totalHours = null;
    this.elapsedSeconds = 0;
  }

  startTimer() {
    this.startPersistentTimer();
  }
  stopTimer() {
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
  }

  updateTimerDisplay() {
    // Subtract confirmed total break seconds
    // If currently on break, subtract time since break start
    let adjustedElapsed = this.elapsedSeconds - (this.totalBreakSeconds || 0);

    if (this.isOnBreak && this.lastBreak?.break_out) {
      const breakStart = this.parseBackendTimeToTimestamp(this.lastBreak.break_out);
      if (breakStart) {
        const currentBreakDuration = Math.floor((Date.now() - breakStart) / 1000);
        adjustedElapsed -= currentBreakDuration;
      }
    }

    if (adjustedElapsed < 0) adjustedElapsed = 0;

    const hrs = Math.floor(adjustedElapsed / 3600);
    const mins = Math.floor((adjustedElapsed % 3600) / 60);
    const secs = adjustedElapsed % 60;
    this.hours = this.formatTime(hrs);
    this.minutes = this.formatTime(mins);
    this.seconds = this.formatTime(secs);
  }

  formatTime(unit: number): string {
    return unit < 10 ? '0' + unit : unit.toString();
  }

  setActiveSideTab(tab: string) {
    this.activeSideTab = tab;
  }
  setActiveTopTab(tab: string) {
    this.activeTopTab = tab;
  }

  private setupStorageSync(): void {
    if (this.isBrowser) {
      this.storageEventListener = (event: StorageEvent) => {
        if (event.key === 'loginTimestamp' || event.key === 'isLoggedIn') {
          const storedTimestamp = localStorage.getItem('loginTimestamp');
          const storedLoginStatus = localStorage.getItem('isLoggedIn');
          if (storedTimestamp && storedLoginStatus === 'true') {
            if (
              !this.isLoggedIn &&
              this.isCurrentSessionValid(parseInt(storedTimestamp))
            ) {
              this.loginTimestamp = parseInt(storedTimestamp);
              this.isLoggedIn = true;
              this.startPersistentTimer();
              const storedFirstLogin = localStorage.getItem(
                'firstLoginTimestamp'
              );
              const storedFirstLoginDisplay = localStorage.getItem(
                'firstLoginDisplayTime'
              );
              if (storedFirstLogin) {
                this.firstLoginTimestamp = parseInt(storedFirstLogin);
              }
              if (storedFirstLoginDisplay) {
                this.displayLoginTime = this.formatTo12Hour(
                  storedFirstLoginDisplay
                );
              } else {
                const storedDisplayTime =
                  localStorage.getItem('displayLoginTime');
                if (storedDisplayTime) {
                  this.displayLoginTime =
                    this.formatTo12Hour(storedDisplayTime);
                }
              }
              if (this.firstLoginTimestamp) {
                this.elapsedSeconds = Math.floor(
                  (Date.now() - this.firstLoginTimestamp) / 1000
                );
              }
              this.startTimeoutMonitoring();
            }
          } else {
            if (this.isLoggedIn) {
              this.clearCurrentSessionState();
              this.resetTimerDisplay();
            }
          }
        }
      };
      window.addEventListener('storage', this.storageEventListener);
    }
  }

  getRemainingTimeUntil1159PM(): string {
    const now = Date.now();
    const remaining = this.FIXED_LOGOUT_TIME - now;
    if (remaining <= 0) {
      return 'Past 11:59 PM';
    }
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((remaining % (1000 * 60)) / 1000);
    return `${this.formatTime(hours)}:${this.formatTime(
      minutes
    )}:${this.formatTime(seconds)} until 11:59 PM logout`;
  }

  isAfter1159PM(): boolean {
    return Date.now() >= this.FIXED_LOGOUT_TIME;
  }

  // --- Methods for Recognition Wall Modal ---

  get badges(): FormArray {
    return this.recognitionForm.get('badges') as FormArray;
  }

  createNewBadgeGroup(): FormGroup {
    return this.fb.group({
      title: ['', Validators.required],
      description: ['', Validators.required],
      count: [1, [Validators.required, Validators.min(1)]],
      image: [null, Validators.required],
    });
  }

  addBadgeField(): void {
    this.badges.push(this.createNewBadgeGroup());
  }

  removeBadgeField(index: number): void {
    this.badges.removeAt(index);
  }

  loadBadgesForDisplay(): void {
    if (!this.userId) return;

    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });

    this.http
      .get(`${environment.apiUrl}/hrms/home/recognitions/${this.userId}`, {
        headers,
      })
      .subscribe({
        next: (response: any) => {
          if (response.data && response.data.length > 0) {
            this.displayBadges = response.data.map((recognition: any) => ({
              id: recognition.id,
              title: recognition.title,
              description: recognition.description,
              count: recognition.count,
              image_path: recognition.image_url,
              image_url: recognition.image_url,
            }));
          } else {
            this.displayBadges = [];
          }
        },
        error: (error) => {
          console.error('Error loading badges for display:', error);
          this.displayBadges = [];
        },
      });
  }

  openModal(): void {
    this.isModalOpen = true;
    this.badges.clear();
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.badges.clear();
  }

  onFileChange(event: any, index: number): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      this.badges.at(index).patchValue({
        image: file,
      });
    }
  }

  onSubmit(): void {
    if (this.recognitionForm.invalid) {
      this.recognitionForm.markAllAsTouched();
      return;
    }
    this.submitAllRecognitions();
  }

  submitAllRecognitions(updatedImageFile: File | null = null): void {
    const formData = new FormData();

    if (!this.userId) {
      this.toastr.error(this.myZoneMessages.user_not_found || 'User not found. Cannot save badges.');
      return;
    }
    formData.append('web_user_id', this.userId.toString());

    let badgeIndex = 0;

    // 1. Process existing badges from the main display list
    this.displayBadges.forEach((badge) => {
      formData.append(`badges[${badgeIndex}][id]`, badge.id);
      formData.append(`badges[${badgeIndex}][title]`, badge.title);
      formData.append(`badges[${badgeIndex}][description]`, badge.description);
      formData.append(`badges[${badgeIndex}][count]`, badge.count.toString());

      if (
        this.editingBadge &&
        badge.id === this.editingBadge.id &&
        updatedImageFile
      ) {
        formData.append(`badges[${badgeIndex}][image]`, updatedImageFile);
      } else {
        formData.append(
          `badges[${badgeIndex}][existing_image]`,
          badge.image_path
        );
      }
      badgeIndex++;
    });

    // 2. Process any newly added badges from the form array
    const newBadges = this.recognitionForm.get('badges')?.value || [];
    newBadges.forEach((newBadge: any) => {
      if (newBadge.title && newBadge.title.trim() !== '') {
        formData.append(`badges[${badgeIndex}][title]`, newBadge.title);
        formData.append(
          `badges[${badgeIndex}][count]`,
          newBadge.count.toString()
        );
        if (newBadge.description) {
          formData.append(
            `badges[${badgeIndex}][description]`,
            newBadge.description
          );
        }
        if (newBadge.image) {
          formData.append(`badges[${badgeIndex}][image]`, newBadge.image);
        }
        badgeIndex++;
      }
    });

    if (badgeIndex === 0) {
      this.toastr.error(this.myZoneMessages.add_badge_warning || 'Please add at least one badge before saving.');
      return;
    }

    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });

    this.loadingService.show();
    this.http
      .post(`${environment.apiUrl}/hrms/home/recognitions`, formData, {
        headers,
      })
      .subscribe({
        next: (response: any) => {
          this.loadingService.hide();
          this.toastr.success(this.myZoneMessages.badges_saved_success || 'Recognition badges saved successfully!');
          this.loadBadgesForDisplay();
          this.closeModal();
          this.closeEditBadgeModal();
        },
        error: (error) => {
          this.loadingService.hide();
          console.error('Error response:', error.error);
          this.toastr.error(this.myZoneMessages.badges_save_failed || 'Failed to save recognition badges.');
        },
      });
  }

  scrollBadges(direction: 'left' | 'right'): void {
    if (!this.badgeSlider) return;
    const slider = this.badgeSlider.nativeElement;
    const scrollAmount = 300;
    slider.scrollLeft += direction === 'left' ? -scrollAmount : scrollAmount;
  }

  // --- Individual badge editing methods ---

  openEditBadgeModal(badge: any): void {
    this.isEditBadgeModalOpen = true;
    this.editingBadge = badge;
    this.editBadgeForm.patchValue({
      title: badge.title,
      description: badge.description,
      count: badge.count,
      image: null,
    });
    this.newImagePreview = null;
    this.selectedEditImage = null;
  }

  closeEditBadgeModal(): void {
    this.isEditBadgeModalOpen = false;
    this.editingBadge = null;
    this.editBadgeForm.reset();
    this.newImagePreview = null;
    this.selectedEditImage = null;
    this.showDeleteConfirmation = false;
  }

  onEditImageChange(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedEditImage = file;
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.newImagePreview = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  }

  removeImagePreview(): void {
    this.newImagePreview = null;
    this.selectedEditImage = null;
    const fileInput = document.getElementById('editImage') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  }

  openDeleteConfirmation(): void {
    this.showDeleteConfirmation = true;
  }

  cancelDelete(): void {
    this.showDeleteConfirmation = false;
  }

  updateBadge(): void {
    if (!this.editingBadge || this.editBadgeForm.invalid) {
      return;
    }

    const badgeIndex = this.displayBadges.findIndex(
      (b) => b.id === this.editingBadge.id
    );

    if (badgeIndex > -1) {
      this.displayBadges[badgeIndex].title =
        this.editBadgeForm.get('title')?.value;
      this.displayBadges[badgeIndex].description =
        this.editBadgeForm.get('description')?.value;
      this.displayBadges[badgeIndex].count =
        this.editBadgeForm.get('count')?.value;
    }

    this.submitAllRecognitions(this.selectedEditImage);
  }

  confirmDeleteBadge(): void {
    this.showDeleteConfirmation = true;
  }

  confirmDelete(): void {
    this.deleteBadge();
  }

  deleteBadge(): void {
    if (!this.editingBadge) return;

    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });

    this.loadingService.show();
    this.http
      .delete(
        `${environment.apiUrl}/hrms/home/recognitions/${this.editingBadge.id}`,
        { headers }
      )
      .subscribe({
        next: (response: any) => {
          this.loadingService.hide();
          this.toastr.success(this.myZoneMessages.badge_deleted_success || 'Badge deleted successfully!');
          this.loadBadgesForDisplay();
          this.closeEditBadgeModal();
        },
        error: (error: any) => {
          this.loadingService.hide();
          console.error('Error deleting badge:', error);
          this.toastr.error(this.myZoneMessages.badge_delete_failed || 'Failed to delete badge. Please try again.');
        },
      });
  }

  scrollWallBadges(direction: 'left' | 'right'): void {
    if (!this.wallBadgeSlider) return;

    const slider = this.wallBadgeSlider.nativeElement;
    const scrollAmount = 170;

    slider.scrollLeft += direction === 'left' ? -scrollAmount : scrollAmount;
  }
}
