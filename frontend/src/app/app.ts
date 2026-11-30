import { Component, OnInit, inject } from '@angular/core';
import { FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, DateSelectArg, EventClickArg, EventDropArg } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { EventService } from './event.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FullCalendarModule],
  template: `
    <div style="max-width: 1000px; margin: 2rem auto; padding: 0 1rem; font-family: sans-serif;">
      <h2>Project Calendar</h2>
      <full-calendar [options]="calendarOptions"></full-calendar>
    </div>
  `
})
export class App implements OnInit {
  private eventService = inject(EventService);

  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay'
    },
    editable: true,
    selectable: true,
    events: [],
    select: (info: DateSelectArg) => this.handleDateSelect(info),
    eventClick: (info: EventClickArg) => this.handleEventClick(info),
    eventDrop: (info: EventDropArg) => this.handleEventDrop(info)
  };

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.eventService.getEvents().subscribe((data) => {
      this.calendarOptions = {
        ...this.calendarOptions,
        events: data
      };
    });
  }

  handleDateSelect(selectInfo: DateSelectArg): void {
    const title = prompt('Enter event title:');
    const calendarApi = selectInfo.view.calendar;
    calendarApi.unselect();

    if (title) {
      this.eventService.createEvent({
        title,
        start: selectInfo.startStr,
        end: selectInfo.endStr,
        allDay: selectInfo.allDay
      }).subscribe(() => this.loadEvents());
    }
  }

  handleEventDrop(dropInfo: EventDropArg): void {
    const { id, startStr, endStr } = dropInfo.event;
    this.eventService.updateEvent(id, {
      start: startStr,
      end: endStr || undefined
    }).subscribe({
      error: () => dropInfo.revert()
    });
  }

  handleEventClick(clickInfo: EventClickArg): void {
    if (confirm(`Delete event '${clickInfo.event.title}'?`)) {
      this.eventService.deleteEvent(clickInfo.event.id).subscribe(() => {
        clickInfo.event.remove();
      });
    }
  }
}