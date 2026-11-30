# Patient No-Show Tracking & Staff Alerts

**Last Updated**: March 25, 2026

---

## Table of Contents

- [What Is No-Show Tracking?](#what-is-no-show-tracking)
- [Who Is This For?](#who-is-this-for)
- [What You Will See](#what-you-will-see)
  - [Orange "No Show" Labels in the Appointments List](#orange-no-show-labels-in-the-appointments-list)
  - [Warning Banner When Booking an Appointment](#warning-banner-when-booking-an-appointment)
  - [No-Show Badge on Patient Detail Pages](#no-show-badge-on-patient-detail-pages)
- [How to Mark an Appointment as "No Show"](#how-to-mark-an-appointment-as-no-show)
- [What Happens When You Book a Flagged Patient](#what-happens-when-you-book-a-flagged-patient)
- [How to Check a Patient's No-Show History](#how-to-check-a-patients-no-show-history)
- [Frequently Asked Questions](#frequently-asked-questions)
- [Tips & Best Practices](#tips--best-practices)

---

## What Is No-Show Tracking?

No-show tracking helps your clinic keep an eye on patients who frequently miss their scheduled appointments. When a patient misses an appointment and you mark it as "No Show," the system keeps a running count. If that count reaches 3 or more, the system will give you a heads-up the next time you try to book an appointment for that patient.

**What this feature does for you:**

- Automatically counts how many times each patient has been marked as a no-show
- Displays an orange warning when you are booking a new appointment for a patient with 3 or more no-shows
- Shows an orange badge on a patient's detail page so you can see their no-show history at a glance
- Makes no-show appointments stand out in orange on the appointments list

**What this feature does NOT do:**

- It does not block you from booking appointments. The warning is just a heads-up -- you can always proceed with the booking.
- It does not send any notifications to patients.
- It does not automatically cancel or change any appointments.

---

## Who Is This For?

This feature is designed for everyone at the front desk and in office management:

- **Receptionists** who book appointments and need to know about a patient's history before confirming
- **Office managers** who want to keep track of scheduling patterns and identify patients who frequently miss appointments
- **Clinical staff** who review patient records and want context about appointment reliability

No special setup or permissions are needed. If you can view appointments and patient records, you will see the no-show information automatically.

---

## What You Will See

Here is a quick overview of the three places where no-show information appears in the system.

### Orange "No Show" Labels in the Appointments List

When you open the **Appointments** page, any appointment that has been marked as "No Show" will now display an **orange label** instead of the standard blue label. This makes it easy to spot missed appointments at a glance.

![Appointments list with orange No Show labels](screenshots/01-appointments-noshow-orange-tags.png)

Notice how "NO_SHOW" appears in orange, while other statuses like "SCHEDULED" remain in their usual colors. You do not need to do anything special -- the orange color appears automatically for any appointment marked as a no-show.

---

### Warning Banner When Booking an Appointment

When you go to the **Book New Appointment** page and select a patient who has 3 or more no-shows on record, a yellow-orange warning banner will appear just below the patient name. The banner shows the exact number of no-shows and asks you to confirm the booking.

**With a flagged patient (3+ no-shows):**

![Booking form showing a warning for a patient with 4 no-shows](screenshots/03-booking-warning-flagged-patient.png)

In this example, Luis Garcia has 4 no-shows on record. The warning reads: "This patient has 4 no-shows on record. Please confirm booking."

**With a patient who has no issues:**

![Booking form with no warning for a clean patient](screenshots/04-booking-no-warning-clean-patient.png)

For patients like Jordan Miles who have fewer than 3 no-shows (or none at all), the booking form looks exactly the same as before -- no warning, no extra steps.

---

### No-Show Badge on Patient Detail Pages

When you open a patient's detail page, patients with any no-shows will have an **orange badge** displayed near their name. The badge shows the exact count.

**Patient with no-shows:**

![Patient detail page showing an orange 4 No-Shows badge](screenshots/05-patient-detail-noshow-badge.png)

Luis Garcia's page shows "4 No-Shows" in an orange badge in the upper-right area of the page header. This gives you instant context about the patient's appointment history.

**Patient with no missed appointments:**

![Patient detail page with no badge](screenshots/06-patient-detail-no-badge.png)

Jordan Miles has no missed appointments, so no badge appears. The page looks the same as it always has.

---

## How to Mark an Appointment as "No Show"

If a patient misses their appointment, you can mark it as a no-show. This updates the no-show count for that patient automatically.

**Steps:**

1. Go to the **Appointments** page by clicking "Appointments" in the left sidebar.

2. Find the appointment for the patient who did not show up.

3. In the **Actions** column on the right side of the appointment row, click the dropdown to see available actions.

4. Click **"Mark No Show"** from the list of actions.

   ![Actions menu showing the Mark No Show option](screenshots/02-mark-no-show-action.png)

5. The appointment status will change to "NO_SHOW" and the label will turn orange.

That is all there is to it. The system automatically updates the patient's no-show count behind the scenes. The next time anyone books an appointment for this patient, the warning will reflect the updated count.

---

## What Happens When You Book a Flagged Patient

When you are booking a new appointment and select a patient with 3 or more no-shows, here is what to expect:

1. Go to the **Appointments** page and click the **"+ Book Appointment"** button in the upper-right corner.

2. On the booking form, click the **Patient** dropdown and select the patient you want to book for.

3. **If the patient has 3 or more no-shows**, a yellow-orange warning banner will appear right below the patient field. It will say something like: "This patient has 4 no-shows on record. Please confirm booking."

4. **Read the warning** and decide how to proceed. You might want to:
   - Double-check with the patient that they intend to keep this appointment
   - Make a note to send an appointment reminder
   - Discuss the situation with your office manager

5. **Continue filling out the form** as usual. Select a provider, choose the appointment type, pick a date and time, and optionally select a room.

6. Click **"Book Appointment"** to complete the booking.

The warning is there to help you make informed decisions. It never prevents you from completing the booking.

**If you change your mind** about the patient, simply select a different patient from the dropdown. The warning will disappear if the new patient has fewer than 3 no-shows.

---

## How to Check a Patient's No-Show History

If you want to see whether a specific patient has any no-shows on record:

1. Click **"Patients"** in the left sidebar to go to the patient list.

2. Find the patient you are looking for and click on their name to open their detail page.

3. Look near the top of the page, next to the patient's name. If they have any no-shows, you will see an **orange badge** showing the count (for example, "4 No-Shows").

4. If you do not see a badge, it means the patient has no missed appointments on record.

This is a quick way to check a patient's history without having to search through past appointments.

---

## Frequently Asked Questions

**Q: Does the warning stop me from booking an appointment?**

No. The warning is informational only. You can always proceed with the booking regardless of how many no-shows a patient has. Think of it as a friendly heads-up, not a roadblock.

**Q: What counts as a "no-show"?**

Any appointment that a staff member has marked as "No Show" using the action button on the Appointments page. Only manually marked appointments count -- the system does not automatically detect no-shows.

**Q: Why does the warning only appear at 3 or more no-shows?**

The threshold is set to 3 to avoid unnecessary alerts for patients who may have missed an appointment once or twice for valid reasons. This keeps the warnings meaningful and avoids alert fatigue.

**Q: Can I remove a no-show from a patient's record?**

The no-show count is based on the status of past appointments. If an appointment was incorrectly marked as "No Show," changing that appointment's status will automatically update the count. Talk to your office manager if you believe a no-show was recorded in error.

**Q: I do not see the orange badge on a patient's page. Is something wrong?**

No. If a patient has never missed an appointment (zero no-shows), no badge will appear. This is normal and expected.

**Q: Does the no-show count ever reset?**

The count reflects all no-shows across the patient's entire history in the system. It does not reset over time. This gives you a complete picture of the patient's attendance record.

---

## Tips & Best Practices

- **Mark no-shows promptly.** The sooner you mark a missed appointment, the more accurate the count will be for the rest of the team.

- **Use the warning as a conversation starter.** When you see the warning during booking, consider reaching out to the patient to confirm they plan to attend. A quick phone call or text reminder can go a long way.

- **Check the patient detail page before calling.** If a patient calls to reschedule, glance at their detail page. The no-show badge gives you helpful context for the conversation.

- **Do not let the warning change how you treat patients.** The no-show count is a tool for better scheduling, not a judgment on the patient. There are many valid reasons people miss appointments.

- **Communicate with your team.** If you notice a patient's no-show count is climbing, let your office manager know. They may want to follow up with the patient or adjust how appointments are scheduled for them.
