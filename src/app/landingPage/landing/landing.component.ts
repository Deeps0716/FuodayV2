import { Component } from "@angular/core";

@Component({
  selector: 'app-landing',
  standalone: false,
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss'
})
export class LandingComponent {
openedIndex: number | null = 0; // Open first by default
  menuOpen = false;

  toggleMenu() {
    this.menuOpen = !this.menuOpen;
  }

  faqs = [
    {
      question: "Is there a free trial available?",
      answer:
        "Yes, you can try us for free for 30 days. If you want, we’ll provide you with a free, personalized 30-minute onboarding call to get you up and running as soon as possible.",
    },
    {
      question: "Can I change my plan later?",
      answer:
        "Yes, you can upgrade or downgrade your plan at any time from your account settings.",
    },
    {
      question: "What is your cancellation policy?",
      answer:
        "You can cancel your subscription at any time. Your plan will remain active until the end of the billing period.",
    },
    {
      question: "Can other info be added to an invoice?",
      answer:
        "Yes, additional billing information such as VAT ID or company name can be added in your billing settings.",
    },
    {
      question: "How does billing work?",
      answer:
        "We bill monthly or annually, depending on the plan you choose. You can view and download all invoices from your dashboard.",
    },
    {
      question: "How do I change my account email?",
      answer:
        "You can change your account email under profile settings. A confirmation will be sent to your new email address.",
    },
  ];

  features = [
    {
      question: "Org Structure Management",
      answer:
        "Easily design and oversee complex hierarchical organizational structures that clearly outline roles and responsibilities.",
    },
    {
      question: "Employee Onboarding",
      answer:
        "In the employee onboarding process, the welcome email, onboarding date, and offer letter are auto-populated, while the candidate can upload their photo, PAN, Aadhaar, bank passbook, relieving letter, and payslips from their previous organization.",
    },
    {
      question: "Employee Profiles",
      answer:
        "Essential employee details — including personal information, profile picture, employment details, educational background, professional experience, and personal summary — are stored in the system and can be edited by the employee.",
    },
    {
      question: "Offer Letter and Policy Documents",
      answer:
        "Generate and manage all documents related to employee onboarding, compliance, and company policies, while securely storing all documents shared by employees in a centralized location.",
    },
    {
      question: "Event Management",
      answer:
        "It enables management to automatically send notifications to a predefined list of recipients for various events such as celebrations, operations, and announcements to employees.",
    },
    {
      question: "Reports",
      answer:
        "HR can instantly download employee reports, enable efficient monitoring and track of employee information and performance.",
    },
    {
      question: "Rewards & Recognition",
      answer:
        "Awards, certificates, medals, and trophies received by employees are listed under the Rewards & Recognition section, helping to boost morale and encourage a positive, high-performance mindset.",
    },
    {
      question: "Attendance Tracking",
      answer: `Attendance is automatically recorded based on daily login and logout activity, capturing total hours worked.
This system promotes transparency and fosters a culture of self-accountability across in-office, remote, and hybrid teams.
Metrics such as Early Arrival, Late Arrival, Absent Days, Punctual Arrival, and Total Attendance are automatically calculated and can be downloaded in both PDF and Excel formats.`,
    },
    {
      question: "Leave Management",
      answer: `Maintain a transparent and integrated record of employee leave data with payroll to ensure accuracy and eliminate rework. Display the total number of leaves available for each category, along with the utilized and remaining balance for every employee. The upcoming eligible holiday list will be displayed, and employees can initiate leave requests and approvals directly from the system.`,
    },

    {
      question: "Shift Management",
      answer:
        "Effortlessly manage both regular and flexible shifts while monitoring employee schedules through comprehensive shift boards.",
    },
    {
      question: "Payroll Automation",
      answer:
        "It automatically manages and process employee payroll activities — such as salary calculations, tax deductions, benefits, reimbursements, and payslip generation — without the need for manual intervention.",
    },
    {
      question: "Task Management ",
      answer:
        "Task management ensures that work is well-structured, progress is visible, and goals are achieved efficiently, according to priorities. Based on this data, goal progress, performance scores, and ratings will be automatically calculated.",
    },
    {
      question: "Performace compliances audit",
      answer:
        "A systematic review process that evaluates whether employee performance and appraisal activities align with organizational policies, standards, and regulatory requirements. Employees can also complete a self-evaluation form, enabling management to analyze individual performance effectively and make informed appraisal decisions.",
    },
    {
      question: "Support",
      answer:
        "The support feature allows users to raise tickets for any technical queries, both internal and external, ensuring timely technical assistance and resolution within the defined deadline.",
    },
  ];

  toggleFAQ(index: number): void {
    this.openedIndex = this.openedIndex === index ? null : index;
  }
}

