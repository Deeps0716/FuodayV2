import { Component, OnInit } from '@angular/core';
import { GeofencingService, OfficeLocation } from '../servicesFiles/geofencing.service';
import { FormBuilder, FormGroup } from '@angular/forms';
import { environment } from '../envirnomentFile/envirnoment';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

declare var google: any;

@Component({
  selector: 'app-geofencing',
  standalone: false,
  templateUrl: './geofencing.component.html',
  styleUrl: './geofencing.component.scss'
})
export class GeofencingComponent implements OnInit {
  form!: FormGroup;
  locations: OfficeLocation[] = [];
  editMode = false;
  adminUserId: number = 0;

  map!: google.maps.Map;
  marker!: google.maps.Marker;
  circle!: google.maps.Circle;
  geofencingMessages: any = {};

  constructor(
    private service: GeofencingService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    if (typeof localStorage !== 'undefined') {
      const user = JSON.parse(localStorage.getItem('adminData') || '{}');
      this.adminUserId = user?.id || 0;
      console.log("Admin_User_Id : ", this.adminUserId);
    }
  }

  ngOnInit() {
    this.globalMessageService.messages$.subscribe(messages => {
      this.geofencingMessages = messages.geofencing || {};
    });

    this.form = this.fb.group({
      id: this.adminUserId,
      name: [''],
      latitude: [''],
      longitude: [''],
      radius_meters: [100]
    });

    this.load();
    setTimeout(() => this.initMap(), 500);
  }

  load() {
    this.service.read().subscribe(res => {
      this.locations = res.data;
    });
  }


  useCurrentLocation() {
    if (!navigator.geolocation) {
      this.toastr.error(this.geofencingMessages.geolocation_not_supported || 'Geolocation not supported');
      return;
    }

    // STEP 1: FAST MODE (prevents timeout)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.setLocation(lat, lng);
      },
      () => {
        // STEP 2: FALLBACK TO HIGH ACCURACY
        this.getHighAccuracyLocation();
      },
      {
        enableHighAccuracy: false,   // 🔑 IMPORTANT CHANGE
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  }

  private getHighAccuracyLocation() {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.setLocation(lat, lng);
      },
      (err) => {
        console.error(err);
        this.toastr.error(this.geofencingMessages.location_timeout || 'Location request timed out. Please search location manually.');
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  }


  setLocation(lat: number, lng: number) {
    const position = { lat, lng };

    this.marker.setPosition(position);
    this.map.setCenter(position);

    this.form.patchValue({
      latitude: lat,
      longitude: lng
    });
  }

  initMap() {
    const center = { lat: 13.0827, lng: 80.2707 }; // default

    this.map = new google.maps.Map(
      document.getElementById('map'),
      {
        center,
        zoom: 15,
      }
    );

    this.marker = new google.maps.Marker({
      position: center,
      map: this.map,
      draggable: true
    });

    this.circle = new google.maps.Circle({
      map: this.map,
      radius: this.form.value.radius_meters,
      fillColor: '#1976d2',
      fillOpacity: 0.2,
      strokeColor: '#1976d2'
    });

    this.circle.bindTo('center', this.marker, 'position');

    // marker drag → update form
    this.marker.addListener('dragend', (e: any) => {
      this.setLocation(e.latLng.lat(), e.latLng.lng());
    });

    // click on map
    this.map.addListener('click', (e: any) => {
      this.marker.setPosition(e.latLng);
      this.updateLatLng(e.latLng.lat(), e.latLng.lng());
    });

    // radius change
    this.form.get('radius_meters')?.valueChanges.subscribe((r) => {
      this.circle.setRadius(Number(r));
    });
    this.initAutocomplete();
  }

  initAutocomplete() {
    const input = document.getElementById('placeSearch') as HTMLInputElement;

    const autocomplete = new google.maps.places.Autocomplete(input, {
      fields: ['geometry', 'name'],
    });

    autocomplete.addListener('place_changed', () => {
      const place = autocomplete.getPlace();

      if (!place.geometry || !place.geometry.location) return;

      const lat = place.geometry.location.lat();
      const lng = place.geometry.location.lng();

      this.setLocation(lat, lng);
    });
  }

  updateLatLng(lat: number, lng: number) {
    this.form.patchValue({
      latitude: lat,
      longitude: lng
    });
  }

  submit() {
    const req = this.editMode
      ? this.service.update(this.form.value)
      : this.service.create(this.form.value);

    req.subscribe(() => {
      this.reset();
      this.load();
    });
  }

  edit(loc: OfficeLocation) {
    this.editMode = true;
    this.form.patchValue(loc);

    const position = {
      lat: Number(loc.latitude),
      lng: Number(loc.longitude)
    };

    this.marker.setPosition(position);
    this.map.setCenter(position);
    this.circle.setRadius(Number(loc.radius_meters));
  }

  remove(id: number) {
    this.service.delete(id).subscribe(() => this.load());
  }

  reset() {
    this.editMode = false;
    this.form.reset({ radius_meters: 100 });
  }
}


