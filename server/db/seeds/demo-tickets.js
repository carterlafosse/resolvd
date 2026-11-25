// Ticket templates for the demo organization: what each ticket says, who raised it, where it is
// in the workflow and its conversation. scripts/lib/seedDemo.js turns them into dated tickets.
//
// Fields:
// - requester, assignee: handles from demo-users.js (assignee null = nobody has picked it up).
// - status: where the ticket ends up. Status counts: 13 closed, 9 resolved, 11 in_progress,
//   5 on_hold, 7 open (5 unassigned, 2 reopened by the requester, so they keep their assignee).
// - sla (optional): 'breached' or 'at_risk' for an active ticket, 'late' for a finished one
//   that was resolved after its deadline. Anything else is on track (or met, once finished).
// - comments: [author, body] in order. 'tech' is a public reply from the assignee, 'note' an
//   internal note from the assignee, 'requester' a public reply from the requester.
//   Worked tickets always start with a 'tech' reply: that's the first response.
//   On hold tickets have no requester reply after the first one (a requester reply would move
//   the ticket back to in progress, as the API does).
//   Reopened tickets end with the requester saying it isn't fixed.

export const DEMO_TICKETS = [
  // ----- Closed (13) -----
  {
    title: 'Outlook keeps asking for my password',
    description:
      'Since this morning Outlook pops up a password box every 10 minutes. I type my password and it goes away, then comes back. Webmail works fine.',
    category: 'Email',
    priority: 'medium',
    requester: 'user3',
    assignee: 'tech1',
    status: 'closed',
    comments: [
      ['tech', 'Hi Aisha, this is usually a stale saved credential. Can I remote in at 2pm?'],
      ['requester', 'Yes, 2pm works.'],
      [
        'note',
        'Cleared the cached Office credentials in Credential Manager and re-signed in. Modern auth was off in the registry, turned it back on.',
      ],
      ['tech', 'All done. Outlook should stop prompting now. Let me know if it comes back.'],
    ],
  },
  {
    title: 'VPN drops every 20 minutes when working from home',
    description:
      'The VPN disconnects about every 20 minutes and I lose whatever I was doing in the TMS. Home internet is fine otherwise. Started after the update last week.',
    category: 'Network',
    priority: 'high',
    requester: 'user1',
    assignee: 'tech2',
    status: 'closed',
    comments: [
      [
        'tech',
        'Thanks Hannah. Could you send me a screenshot of the VPN client version (Help > About)?',
      ],
      ['requester', 'It says 5.2.1.'],
      [
        'note',
        'Known issue in 5.2.1 with the idle timer. 5.2.3 fixes it. Pushed the update through Intune.',
      ],
      ['tech', 'I pushed a fixed version to your laptop. Please restart when you get a moment.'],
      ['requester', 'Restarted, been connected for two hours now. Thanks!'],
    ],
  },
  {
    title: 'New hire setup: Ben Carter, Dispatch, starts Monday',
    description:
      'Ben Carter starts Monday in Dispatch. He needs a laptop, an email account, TMS access and a desk phone. Manager is Hannah Cole.',
    category: 'Account Access',
    priority: 'medium',
    requester: 'user5',
    assignee: 'tech3',
    status: 'closed',
    sla: 'late',
    comments: [
      ['tech', 'Got it Mei. Laptop is imaged, I will create the accounts today.'],
      [
        'note',
        'TMS licence pool is empty. Asked Priya to approve one more seat before I can finish.',
      ],
      ['requester', 'Any update? He starts tomorrow.'],
      [
        'tech',
        'Sorry for the wait, the TMS licence needed approval. Everything is ready now and the laptop is at the Dispatch desk.',
      ],
    ],
  },
  {
    title: 'Label printer in Bay 3 jamming constantly',
    description:
      'Zebra printer in Bay 3 jams every few labels. We have cleaned it and reloaded the roll. Shipping is backing up.',
    category: 'Hardware',
    priority: 'high',
    requester: 'user2',
    assignee: 'tech3',
    status: 'closed',
    comments: [
      ['tech', 'On my way down to Bay 3 now.'],
      [
        'note',
        'Platen roller worn flat. Swapped with the spare from the cupboard. Ordered two more spares.',
      ],
      ['tech', 'Replaced a worn roller. Printed 50 test labels without a jam.'],
    ],
  },
  {
    title: 'Need access to the Finance shared drive',
    description:
      'I moved from Sales to Finance last week and cannot open the Finance shared drive (S:). Manager approval is attached to my transfer email.',
    category: 'Account Access',
    priority: 'low',
    requester: 'user3',
    assignee: 'tech1',
    status: 'closed',
    comments: [
      ['tech', 'Hi Aisha, I can see the approval. Adding you to the Finance group now.'],
      [
        'tech',
        'Done. Sign out and back in (or restart) and the S: drive will show up. I also removed the old Sales access.',
      ],
    ],
  },
  {
    title: 'MFA codes not arriving on new phone',
    description:
      'I got a new phone and the authenticator app has no account in it. I cannot sign in to anything. Please help ASAP, I have a client call at 11.',
    category: 'Account Access',
    priority: 'critical',
    requester: 'user4',
    assignee: 'tech2',
    status: 'closed',
    comments: [
      ['tech', 'Hi Kevin, calling you now to verify your identity and reset MFA.'],
      ['note', 'Verified by callback to the number in HR records. Reset MFA registration.'],
      ['tech', 'MFA is reset. You registered the new phone while we were on the call.'],
    ],
  },
  {
    title: 'Teams audio cuts out in every meeting',
    description:
      'People say my voice cuts out on every Teams call. Using the headset that came with the laptop.',
    category: 'Software',
    priority: 'medium',
    requester: 'user7',
    assignee: 'tech1',
    status: 'closed',
    comments: [
      [
        'tech',
        'Hi Sofia, does it also happen on a test call (Settings > Devices > Make a test call)?',
      ],
      ['requester', 'Yes, the test call sounds choppy too.'],
      ['note', 'USB headset on a front hub port. Moved it to the rear port, audio clean.'],
      [
        'tech',
        'The headset was on a USB hub that drops power. I moved it to a direct port and the test call sounds clear.',
      ],
    ],
  },
  {
    title: 'Laptop very slow',
    description: 'My laptop is really slow. Everything takes forever. Can someone look?',
    category: 'Hardware',
    priority: 'low',
    requester: 'user8',
    assignee: 'tech3',
    status: 'closed',
    sla: 'late',
    comments: [
      ['tech', 'Hi Owen, is it slow all the time or only with certain programs?'],
      ['requester', 'Mostly when I have Excel and Chrome open. It is 5 years old.'],
      [
        'note',
        'Only 8 GB RAM and a failing SSD per SMART. Replacement laptop approved, waited on stock.',
      ],
      [
        'tech',
        'Your laptop is being replaced. The new one is set up with your files copied over. Sorry it took a while, we were waiting for stock.',
      ],
    ],
  },
  {
    title: 'Cannot print to the 2nd floor copier',
    description:
      'Print jobs to the 2nd floor copier sit in the queue and never print. Other people can print fine.',
    category: 'Hardware',
    priority: 'medium',
    requester: 'user5',
    assignee: 'tech2',
    status: 'closed',
    comments: [
      ['tech', 'I removed and re-added the printer on your laptop remotely. Try again?'],
      ['requester', 'Works now, thank you.'],
    ],
  },
  {
    title: 'Excel crashes when opening the fuel cost workbook',
    description:
      'Excel closes without an error when I open Fuel Costs 2026.xlsx. Other files are fine. I need this for month end.',
    category: 'Software',
    priority: 'high',
    requester: 'user3',
    assignee: 'tech1',
    status: 'closed',
    comments: [
      ['tech', 'Can you send me the file path? I will try it from my machine.'],
      ['note', 'Crashes on any machine. Corrupt pivot cache. Opened in safe mode and rebuilt.'],
      [
        'tech',
        'The pivot table inside the file was corrupted. I rebuilt it and saved a repaired copy next to the original.',
      ],
      ['requester', 'Perfect, the numbers all look right.'],
    ],
  },
  {
    title: 'Wi-Fi in the warehouse office is dead',
    description: 'No Wi-Fi in the warehouse office since this morning. Wired is ok.',
    category: 'Network',
    priority: 'high',
    requester: 'user2',
    assignee: 'tech2',
    status: 'closed',
    comments: [
      ['tech', 'Thanks Tom. The access point there is showing offline, heading over.'],
      ['note', 'PoE port on switch 2 had shut down after a power blip. Bounced the port.'],
      ['tech', 'The access point is back online. Wi-Fi should be working again.'],
    ],
  },
  {
    title: 'Please reset my password',
    description:
      'I forgot my password after the holiday and the self-service reset says my account is not enrolled.',
    category: 'Account Access',
    priority: 'medium',
    requester: 'user6',
    assignee: 'tech3',
    status: 'closed',
    comments: [
      [
        'tech',
        'Hi Jake, I reset it and sent a temporary password to your manager. You will be asked to change it at sign-in. I also enrolled you in self-service reset.',
      ],
    ],
  },
  {
    title: 'Shared mailbox dispatch@ missing from Outlook',
    description:
      'The dispatch@ shared mailbox disappeared from my Outlook folder list. I still see it in webmail.',
    category: 'Email',
    priority: 'medium',
    requester: 'user1',
    assignee: 'tech1',
    status: 'closed',
    comments: [
      ['tech', 'I re-added the mailbox to your account. Restart Outlook and it should appear.'],
      ['requester', 'It is back, thanks.'],
    ],
  },

  // ----- Resolved, waiting for the requester to confirm (9) -----
  {
    title: 'Second monitor not detected after docking',
    description:
      'When I dock my laptop only one of the two monitors comes on. The other says no signal. Tried a different cable.',
    category: 'Hardware',
    priority: 'medium',
    requester: 'user7',
    assignee: 'tech3',
    status: 'resolved',
    comments: [
      ['tech', 'Hi Sofia, I will update the dock firmware remotely this afternoon.'],
      ['note', 'Dock firmware was 3 versions behind. Updated firmware and display driver.'],
      ['tech', 'Firmware and driver updated. Both screens should come on when you dock.'],
    ],
  },
  {
    title: 'Getting lots of phishing emails pretending to be FedEx',
    description:
      'I have had 6 emails today saying a FedEx parcel is held and asking me to click a link. I have not clicked anything.',
    category: 'Email',
    priority: 'high',
    requester: 'user8',
    assignee: 'tech2',
    status: 'resolved',
    comments: [
      ['tech', 'Thanks for reporting and for not clicking, Owen. I am blocking the sender now.'],
      [
        'note',
        'Added the sending domain and URL pattern to the block list, purged 41 copies org-wide.',
      ],
      ['tech', 'Blocked the sender and removed the emails from every mailbox.'],
    ],
  },
  {
    title: 'Need Adobe Acrobat to edit PDFs',
    description:
      'I need to edit and sign PDF contracts. Can I get Acrobat Pro? My manager Kevin approved.',
    category: 'Software',
    priority: 'low',
    requester: 'user4',
    assignee: 'tech1',
    status: 'resolved',
    comments: [
      ['tech', 'Licence assigned. Acrobat Pro will install from Company Portal.'],
      ['requester', 'Installed, thanks.'],
      ['tech', 'Great, marking this resolved.'],
    ],
  },
  {
    title: 'Scanner sends to the wrong email address',
    description:
      'When I scan to email on the front desk copier it goes to the old reception address, not mine.',
    category: 'Hardware',
    priority: 'low',
    requester: 'user7',
    assignee: 'tech3',
    status: 'resolved',
    comments: [['tech', 'Updated your address book entry on the copier. Try a test scan?']],
  },
  {
    title: 'TMS login says licence expired',
    description:
      'The transport management system says "licence expired" when I log in. Dispatch cannot assign loads without it!!',
    category: 'Software',
    priority: 'critical',
    requester: 'user1',
    assignee: 'tech2',
    status: 'resolved',
    comments: [
      ['tech', 'Looking at it right now, Hannah.'],
      ['note', 'Vendor licence server had an expired cert. Called vendor support, cert renewed.'],
      ['tech', 'The vendor fixed a certificate on their side. You should be able to log in.'],
    ],
  },
  {
    title: 'Calendar invites showing wrong time zone',
    description:
      'Meetings I send show an hour off for people in the Denver office. My laptop clock is right.',
    category: 'Email',
    priority: 'low',
    requester: 'user5',
    assignee: 'tech1',
    status: 'resolved',
    comments: [
      ['tech', 'Your Outlook time zone was set separately from Windows. I corrected it.'],
      ['note', 'Outlook > Options > Calendar time zone was UTC-6. Set to match Windows.'],
    ],
  },
  {
    title: 'Keyboard missing keys',
    description: 'Two keys came off my keyboard (E and R). Hard to type.',
    category: 'Hardware',
    priority: 'low',
    requester: 'user6',
    assignee: 'tech3',
    status: 'resolved',
    comments: [['tech', 'Left a new keyboard on your desk. Old one is recycled.']],
  },
  {
    title: 'OneDrive not syncing my Documents folder',
    description:
      'OneDrive shows a red X and says sync is paused. I have files on there I need for a meeting tomorrow.',
    category: 'Software',
    priority: 'high',
    requester: 'user3',
    assignee: 'tech1',
    status: 'resolved',
    comments: [
      ['tech', 'Hi Aisha, I see a file with a name OneDrive does not allow. Fixing now.'],
      ['tech', 'Renamed the file with a colon in its name and sync finished.'],
    ],
  },
  {
    title: 'Card reader at the warehouse door not working',
    description: 'My badge does not open the warehouse side door. Works on the front door.',
    category: 'Other',
    priority: 'medium',
    requester: 'user2',
    assignee: 'tech3',
    status: 'resolved',
    comments: [
      ['tech', 'Your badge was missing from the warehouse door group. Added it.'],
      ['requester', 'Tried it, door opens now.'],
      ['tech', 'Great.'],
    ],
  },

  // ----- In progress (11: 2 breached, 1 at risk) -----
  {
    title: 'Email bouncing from one customer domain',
    description:
      'Every email I send to anyone at greenline-freight.com bounces with "550 rejected". Other customers get my emails. This is one of our biggest accounts.',
    category: 'Email',
    priority: 'critical',
    requester: 'user4',
    assignee: 'tech2',
    status: 'in_progress',
    sla: 'breached',
    comments: [
      ['tech', 'Hi Kevin, can you forward me one of the bounce messages?'],
      ['requester', 'Forwarded.'],
      [
        'note',
        'Their gateway rejects us because our SPF record lacks the new mail relay. DNS change submitted, waiting on propagation.',
      ],
      [
        'requester',
        'This is still happening and they are asking why we are ignoring them. Please escalate.',
      ],
    ],
  },
  {
    title: 'Handheld scanners losing connection in aisle 12',
    description:
      'The RF handheld scanners drop off the network in aisles 11 to 14. Pickers have to walk back to the front to reconnect. Slowing everything down.',
    category: 'Network',
    priority: 'high',
    requester: 'user2',
    assignee: 'tech2',
    status: 'in_progress',
    sla: 'breached',
    comments: [
      ['tech', 'Thanks Tom, I will do a Wi-Fi survey of that area this afternoon.'],
      [
        'note',
        'Survey shows a dead zone behind the new racking. Need another access point; quote requested.',
      ],
    ],
  },
  {
    title: 'Payroll export to the bank failing',
    description:
      'The payroll export file is rejected by the bank portal with "invalid format". Payroll runs on Thursday.',
    category: 'Software',
    priority: 'critical',
    requester: 'user3',
    assignee: 'tech1',
    status: 'in_progress',
    sla: 'at_risk',
    comments: [
      ['tech', 'Hi Aisha, I am on it. Can you send me the rejection screenshot?'],
      ['requester', 'Sent.'],
      ['note', 'The bank changed the date format in their spec. Updating the export template.'],
    ],
  },
  {
    title: 'Set up laptops for two warehouse supervisors',
    description:
      'We are promoting two pickers to supervisors (Ana Silva and Rob Grant). They need laptops and access to the WMS reports.',
    category: 'Hardware',
    priority: 'medium',
    requester: 'user8',
    assignee: 'tech3',
    status: 'in_progress',
    comments: [
      ['tech', 'Hi Owen, I have two laptops ready to image. Do they need email accounts too?'],
      ['requester', 'Yes please, both.'],
    ],
  },
  {
    title: 'Website contact form emails not arriving',
    description:
      'Customer Service has not received any contact form emails from the website since Friday. Customers are calling to ask why we did not reply.',
    category: 'Email',
    priority: 'high',
    requester: 'user7',
    assignee: 'tech1',
    status: 'in_progress',
    comments: [
      ['tech', 'Thanks Sofia. I can see the form is still submitting. Checking the mail side.'],
      ['note', 'Messages land in quarantine as spoofed. Adding an allow rule for the web host.'],
    ],
  },
  {
    title: 'Docking station keeps disconnecting USB devices',
    description:
      'My mouse and keyboard on the dock disconnect for a few seconds randomly, maybe 10 times a day.',
    category: 'Hardware',
    priority: 'low',
    requester: 'user5',
    assignee: 'tech3',
    status: 'in_progress',
    comments: [['tech', 'Hi Mei, I will swap your dock for a spare tomorrow morning.']],
  },
  {
    title: 'Need Power BI access for fleet reports',
    description:
      'I need to view the fleet maintenance dashboards in Power BI. My manager said IT can give access.',
    category: 'Account Access',
    priority: 'low',
    requester: 'user6',
    assignee: 'tech1',
    status: 'in_progress',
    comments: [
      ['tech', 'Hi Jake, I have asked the report owner which workspace role you need.'],
      ['note', 'Waiting for Fleet manager to confirm viewer vs contributor.'],
    ],
  },
  {
    title: 'Phones in Dispatch ringing but no audio',
    description:
      'Desk phones in Dispatch ring but when we pick up there is no audio either way. Mobiles work. We are missing driver calls.',
    category: 'Network',
    priority: 'critical',
    requester: 'user1',
    assignee: 'tech2',
    status: 'in_progress',
    comments: [
      ['tech', 'Hi Hannah, sounds like a SIP issue. Checking the firewall now.'],
      [
        'note',
        'Firewall update re-enabled SIP ALG. Disabled it; asking Dispatch to test before I resolve.',
      ],
      ['tech', 'I made a change on the firewall. Can you try a call?'],
    ],
  },
  {
    title: 'Mileage spreadsheet macros blocked',
    description:
      'The mileage claims spreadsheet says macros are blocked by your administrator. I need it to submit my claim.',
    category: 'Software',
    priority: 'medium',
    requester: 'user4',
    assignee: 'tech1',
    status: 'in_progress',
    comments: [
      [
        'tech',
        'Hi Kevin, Windows blocks macros in files from the internet. I will sign the macro so it is trusted.',
      ],
    ],
  },
  {
    title: 'Conference room TV not showing laptop screen',
    description:
      'The TV in the big meeting room shows "no signal" when we plug in the HDMI. Board meeting on Thursday.',
    category: 'Hardware',
    priority: 'medium',
    requester: 'user5',
    assignee: 'tech3',
    status: 'in_progress',
    comments: [
      ['tech', 'I will test the cable and the wall plate today.'],
      ['note', 'Wall plate HDMI is fine; the TV input is set to HDMI 2. Ordering a new cable too.'],
    ],
  },
  {
    title: 'Antivirus flagging the route planning tool',
    description:
      'Defender quarantined RoutePlanner.exe this morning and now it will not start. We need it for tomorrow morning routes.',
    category: 'Software',
    priority: 'high',
    requester: 'user8',
    assignee: 'tech2',
    status: 'in_progress',
    comments: [
      ['tech', 'Checking whether the new version is signed by the vendor.'],
      ['requester', 'Thanks, it is quite urgent.'],
      ['note', 'Hash matches vendor download. Submitting false positive and adding exclusion.'],
    ],
  },

  // ----- On hold (5: 1 breached, 1 at risk). The first reply asks the requester something. -----
  {
    title: 'Cannot open attachments from the insurance portal',
    description:
      'PDF attachments from the insurance portal download as .dat files and will not open.',
    category: 'Email',
    priority: 'medium',
    requester: 'user6',
    assignee: 'tech1',
    status: 'on_hold',
    sla: 'breached',
    comments: [
      [
        'tech',
        'Hi Jake, could you forward one of those emails to me as an attachment? I need the original message to see what is wrong.',
      ],
      ['note', 'Reminder sent by phone, no answer yet.'],
    ],
  },
  {
    title: 'Laptop battery swelling',
    description:
      'The trackpad on my laptop is lifting up and the case does not close properly anymore.',
    category: 'Hardware',
    priority: 'high',
    requester: 'user7',
    assignee: 'tech3',
    status: 'on_hold',
    sla: 'at_risk',
    comments: [
      [
        'tech',
        'Please stop using the laptop and unplug it, a swelling battery can be dangerous. When can you drop it at the IT desk? I have a loaner ready.',
      ],
      ['note', 'Warranty claim opened with the vendor.'],
    ],
  },
  {
    title: 'Request: second monitor for home office',
    description: 'Could I get a second monitor for working from home two days a week?',
    category: 'Hardware',
    priority: 'low',
    requester: 'user3',
    assignee: 'tech3',
    status: 'on_hold',
    comments: [
      [
        'tech',
        'Hi Aisha, home equipment needs your manager to approve. Could you ask them to reply here?',
      ],
    ],
  },
  {
    title: 'Error 0x80070005 when installing updates',
    description: 'Windows Update fails every night with error 0x80070005.',
    category: 'Software',
    priority: 'medium',
    requester: 'user8',
    assignee: 'tech2',
    status: 'on_hold',
    comments: [
      ['tech', 'Hi Owen, I need the laptop overnight to repair it. Which day can you leave it?'],
    ],
  },
  {
    title: 'Old employee still in the all-staff email list',
    description:
      'Dave from Sales left in September but still gets all-staff emails on his personal forward.',
    category: 'Email',
    priority: 'medium',
    requester: 'user5',
    assignee: 'tech1',
    status: 'on_hold',
    comments: [
      [
        'tech',
        'Thanks Mei. Can HR confirm his leaving date so I can close the account under the retention policy?',
      ],
      ['note', 'Removed the external forward already. Account disable pending HR date.'],
    ],
  },

  // ----- Open (7: 5 unassigned, 2 reopened by the requester) -----
  {
    title: 'Cannot log in to the timesheet system',
    description:
      'I get "user not found" when I log in to the timesheet site. I need to submit hours today before payroll cutoff.',
    category: 'Account Access',
    priority: 'high',
    requester: 'user2',
    assignee: null,
    status: 'open',
    sla: 'breached',
    comments: [],
  },
  {
    title: 'Whole Customer Service team cannot reach the CRM',
    description:
      'None of us in Customer Service can open the CRM. It just spins. Phones are ringing and we cannot look anything up.',
    category: 'Network',
    priority: 'critical',
    requester: 'user7',
    assignee: null,
    status: 'open',
    sla: 'at_risk',
    comments: [],
  },
  {
    title: 'Mouse not working',
    description: 'my mouse stopped working. tried new batteries',
    category: 'Hardware',
    priority: 'low',
    requester: 'user6',
    assignee: null,
    status: 'open',
    comments: [],
  },
  {
    title: 'Request: add the new driver to the dispatch distribution list',
    description:
      'Please add Luis Moreno (new driver, starts next week) to the drivers@ distribution list.',
    category: 'Email',
    priority: 'low',
    requester: 'user1',
    assignee: null,
    status: 'open',
    comments: [],
  },
  {
    title: 'Something is wrong with my computer',
    description:
      'It keeps showing a message about storage and some programs are really slow to open. Not sure what to do.',
    category: null,
    priority: 'medium',
    requester: 'user4',
    assignee: null,
    status: 'open',
    comments: [],
  },
  {
    title: 'Printer prints blank pages',
    description: 'The office printer next to Finance prints blank pages for everything I send.',
    category: 'Hardware',
    priority: 'medium',
    requester: 'user3',
    assignee: 'tech3',
    status: 'open',
    sla: 'breached',
    comments: [
      ['tech', 'Replaced the toner cartridge, it was empty but not reporting it.'],
      ['requester', 'Still printing blank pages, sorry. Even with the new toner.'],
    ],
  },
  {
    title: 'Teams notifications not showing',
    description:
      'I do not get any pop-up when someone messages me in Teams. I keep missing messages from drivers.',
    category: 'Software',
    priority: 'medium',
    requester: 'user1',
    assignee: 'tech1',
    status: 'open',
    comments: [
      ['tech', 'Turned on banners for Teams in Windows notification settings.'],
      ['requester', 'Worked for a day but they stopped again this morning.'],
    ],
  },
];
