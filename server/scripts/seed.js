// Seeds demo admin editors, 1 demo client login account, clients, projects, activities, and notifications.
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Client = require('../src/models/Client');
const Project = require('../src/models/Project');
const Activity = require('../src/models/Activity');
const Appointment = require('../src/models/Appointment');
const Availability = require('../src/models/Availability');
const Notification = require('../src/models/Notification');
const Payment = require('../src/models/Payment');
const PortfolioItem = require('../src/models/PortfolioItem');
const Report = require('../src/models/Report');

const DEMO_PASSWORD = 'Demo@1234';

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const monthsAgo = (months, dayOfMonth = 14) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - months, dayOfMonth, 12, 0, 0);
};

const EDITORS = [
  {
    name: 'Ananya Reddy',
    email: 'ananya.reddy@editflow.demo',
    phone: '+91 90000 00101',
    company: 'Ananya Reddy Studio',
    clients: [
      { name: 'Sneha Kapoor', email: 'sneha.kapoor@example.com', phone: '+91 90000 10001', company: 'Kapoor Weddings', category: 'Wedding & Events', notes: 'Wedding planner, prefers WhatsApp for feedback', rating: 5, feedback: 'Delivered our reception film ahead of schedule with clean audio.' },
      { name: 'Arjun Nair', email: 'arjun.nair@example.com', phone: '+91 90000 10002', company: 'Nair Destination Films', category: 'Wedding Films', notes: 'Destination wedding photographer in Kochi, shares raw files on Drive' },
      { name: 'Kavya Menon', email: 'kavya.menon@example.com', phone: '+91 90000 10003', company: 'Menon Decor Studio', category: 'Brand Reels', notes: 'Boutique decor studio owner, needs vertical Instagram reels', rating: 5, feedback: 'Sharp pacing and great color tone on our launch reel.' },
      { name: 'Vikram Rao', email: 'vikram.rao@example.com', phone: '+91 90000 10004', company: 'Rao Live Events', category: 'Event Highlights', notes: 'Event coordinator, approves final cuts with Frame.io timestamps' },
      { name: 'Farhan Sheikh', email: 'farhan.sheikh@example.com', phone: '+91 90000 10005', company: 'WanderFrame Co.', category: 'Travel Cinematics', notes: 'Pre-wedding and travel filmmaker, prefers warm film LUTs', rating: 4, feedback: 'Balanced dialogue and music smoothly.' },
      { name: 'Ishita Bose', email: 'ishita.bose@example.com', phone: '+91 90000 10006', company: 'Nritya Academy', category: 'Stage Recitals', notes: 'Classical dance academy founder, records stage recitals' },
      { name: 'Harsh Patel', email: 'harsh.patel@example.com', phone: '+91 90000 10007', company: 'Patel Hospitality', category: 'Event Highlights', notes: 'Catering business owner, commissions festival event recaps' },
      { name: 'Divya Narayanan', email: 'divya.narayanan@example.com', phone: '+91 90000 10008', company: 'Divya Bridal Studio', category: 'Instagram Reels', notes: 'Bridal stylist, always needs clean 9:16 teaser cuts', rating: 5, feedback: 'Captions and beats matched perfectly.' },
      { name: 'Karthik Subramanian', email: 'karthik.subramanian@example.com', phone: '+91 90000 10009', company: 'Madras Acoustic Live', category: 'Music & Events', notes: 'Live band manager, requires multi-cam audio sync' },
      { name: 'Pooja Deshmukh', email: 'pooja.deshmukh@example.com', phone: '+91 90000 10010', company: 'Courtyard Heritage Venue', category: 'Promotional Videos', notes: 'Heritage venue coordinator, prefers 4K MP4 masters' },
    ],
    projects: [
      { clientIndex: 0, title: 'Reception highlight film', category: 'Wedding Films', daysOffset: -125, price: 42000, status: 'paid', paidMonthsAgo: 4, progress: 100, revisions: ['Swap reception entry song to acoustic cover', 'Color match stage spotlights'] },
      { clientIndex: 4, title: 'Travel vlog: Coorg episode 4', category: 'Travel Films', daysOffset: -92, price: 14500, status: 'paid', paidMonthsAgo: 3, progress: 100, revisions: ['Lower background music under cafe interview'] },
      { clientIndex: 2, title: 'Brand launch teaser', category: 'Product Advertisements', daysOffset: -60, price: 26000, status: 'paid', paidMonthsAgo: 2, progress: 100, revisions: ['Add boutique logo bumper at the end', 'Tighten opening 3 shots'] },
      { clientIndex: 7, title: 'Mehendi ceremony reel', category: 'Instagram Reels', daysOffset: -28, price: 12000, status: 'paid', paidMonthsAgo: 1, progress: 100 },
      { clientIndex: 1, title: 'Kochi sangeet full edit', category: 'Wedding Films', daysOffset: -4, price: 36000, status: 'delivered', progress: 95, revisions: ['Trim speech pause at 04:10', 'Normalize dhol audio peaks'] },
      { clientIndex: 6, title: 'Diwali gala recap film', category: 'Event Highlights', daysOffset: 10, price: 19500, status: 'delivered', progress: 95 },
      { clientIndex: 5, title: 'Arangetram stage multi-cam cut', category: 'Event Highlights', daysOffset: 3, price: 22000, status: 'review', progress: 75, revisions: ['Sync wide camera during second piece', 'Fix lower-third title spelling', 'Warm up skin tones on closeups'] },
      { clientIndex: 8, title: 'Acoustic night concert reel', category: 'Cinematic Videos', daysOffset: 6, price: 15000, status: 'review', progress: 80, revisions: ['Boost lead vocal clarity at 00:48'] },
      { clientIndex: 3, title: 'Haldi morning candid montage', category: 'Wedding Films', daysOffset: 2, price: 16500, status: 'editing', progress: 45 },
      { clientIndex: 9, title: 'Courtyard venue showcase film', category: 'Corporate Videos', daysOffset: 5, price: 28500, status: 'editing', progress: 50, revisions: ['Stabilize drone sweep over lawn', 'Include twilight lantern shot'] },
      { clientIndex: 0, title: 'Wedding ceremony documentary cut', category: 'Wedding Films', daysOffset: -3, price: 45000, status: 'editing', progress: 60, revisions: ['Use lapel mic audio for vows', 'Add slow-motion confetti transition'] },
      { clientIndex: 7, title: 'Bridal lookbook promo reel', category: 'Instagram Reels', daysOffset: -6, price: 8500, status: 'editing', progress: 35 },
    ],
  },
  {
    name: 'Rohan Mehta',
    email: 'rohan.mehta@editflow.demo',
    phone: '+91 90000 00102',
    company: 'Mehta Creator Cuts',
    clients: [
      { name: 'Aarav Kulkarni', email: 'aarav.kulkarni@example.com', phone: '+91 90000 20001', company: 'TechByte India', category: 'YouTube Creators', notes: 'Weekly tech review YouTube channel' },
      { name: 'Nandini Verma', email: 'nandini.verma@example.com', phone: '+91 90000 20002', company: 'ReadWithNandini', category: 'YouTube Creators', notes: 'Book review and study-with-me creator' },
      { name: 'Pixel Fitness Studio', email: 'media@pixelfitness.example.com', phone: '+91 90000 20003', company: 'Pixel Fitness', category: 'Fitness & Social', notes: 'Workout reels and transformation stories' },
    ],
    projects: [
      { clientIndex: 0, title: 'Flagship phone camera shootout', category: 'YouTube Videos', daysOffset: -70, price: 18000, status: 'paid', paidMonthsAgo: 2, progress: 100, revisions: ['Add 100% crop comparison label'] },
      { clientIndex: 1, title: 'Top 5 productivity books review', category: 'YouTube Videos', daysOffset: -5, price: 7500, status: 'delivered', progress: 95 },
      { clientIndex: 2, title: 'Monsoon home workout challenge', category: 'Instagram Reels', daysOffset: 3, price: 9500, status: 'review', progress: 75, revisions: ['Make timer overlay larger on mobile'] },
      { clientIndex: 0, title: 'Budget laptop teardown episode', category: 'YouTube Videos', daysOffset: -2, price: 15000, status: 'editing', progress: 40 },
    ],
  },
  {
    name: 'Meera Iyer',
    email: 'meera.iyer@editflow.demo',
    phone: '+91 90000 00103',
    company: 'Iyer Post Production',
    clients: [
      { name: 'Lakshmi Foods', email: 'brand@lakshmifoods.example.com', phone: '+91 90000 30001', company: 'Lakshmi Foods', category: 'Corporate & Ads', notes: 'FMCG social ads and retail screens' },
      { name: 'Kaveri Jewellers', email: 'marketing@kaverijewels.example.com', phone: '+91 90000 30002', company: 'Kaveri Jewellers', category: 'Product Ads', notes: 'Festive showroom commercials' },
      { name: 'Siddharth Joshi', email: 'siddharth.joshi@example.com', phone: '+91 90000 30003', company: 'Joshi Architects', category: 'Architecture Films', notes: 'Independent architecture studio films' },
    ],
    projects: [
      { clientIndex: 0, title: 'Filter coffee heritage ad (30s)', category: 'Product Advertisements', daysOffset: -45, price: 32000, status: 'paid', paidMonthsAgo: 1, progress: 100, revisions: ['Brighten kitchen tabletop shot'] },
      { clientIndex: 1, title: 'Bridal gold collection campaign', category: 'Product Advertisements', daysOffset: 4, price: 41000, status: 'delivered', progress: 95 },
      { clientIndex: 2, title: 'Courtyard home walkthrough film', category: 'Corporate Videos', daysOffset: 2, price: 24000, status: 'review', progress: 80, revisions: ['Soften wind noise on terrace clip'] },
      { clientIndex: 0, title: 'Masala pack retail display loop', category: 'Corporate Videos', daysOffset: -4, price: 11000, status: 'editing', progress: 50 },
    ],
  },
];

async function runSeed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed script in production.');
  }

  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is missing in server/.env');
  }

  const dbName = uri.split('/').pop().split('?')[0];
  if (dbName.endsWith('_test')) {
    throw new Error(`Refusing to seed test database "${dbName}". Use development MONGO_URI.`);
  }

  await mongoose.connect(uri);
  console.log(`Connected to ${mongoose.connection.name}`);

  // Remove only existing @editflow.demo users and their data.
  const existingDemoUsers = await User.find({ email: /@editflow\.demo$/i }).select('_id');
  const demoUserIds = existingDemoUsers.map((u) => u._id);

  if (demoUserIds.length > 0) {
    await Promise.all([
      Project.deleteMany({ user: { $in: demoUserIds } }),
      Client.deleteMany({ $or: [{ user: { $in: demoUserIds } }, { accountUser: { $in: demoUserIds } }] }),
      Payment.deleteMany({ user: { $in: demoUserIds } }),
      PortfolioItem.deleteMany({ user: { $in: demoUserIds } }),
      Report.deleteMany({ user: { $in: demoUserIds } }),
      Appointment.deleteMany({ adminUser: { $in: demoUserIds } }),
      Availability.deleteMany({ adminUser: { $in: demoUserIds } }),
      Activity.deleteMany({ user: { $in: demoUserIds } }),
      Notification.deleteMany({ recipient: { $in: demoUserIds } }),
      User.deleteMany({ _id: { $in: demoUserIds } }),
    ]);
  }

  let totalClients = 0;
  let totalProjects = 0;
  let ananyaUser = null;
  let snehaClient = null;
  let snehaProject = null;

  for (const editor of EDITORS) {
    const user = await User.create({
      name: editor.name,
      email: editor.email,
      password: DEMO_PASSWORD,
      role: 'admin',
      phone: editor.phone,
      company: editor.company,
    });

    if (editor.email === 'ananya.reddy@editflow.demo') {
      ananyaUser = user;
    }

    const createdClients = [];
    for (const clientData of editor.clients) {
      const client = await Client.create({ ...clientData, user: user._id });
      createdClients.push(client);
      totalClients += 1;
      if (editor.email === 'ananya.reddy@editflow.demo' && client.name === 'Sneha Kapoor') {
        snehaClient = client;
      }
    }

    for (const proj of editor.projects) {
      const revisions = (proj.revisions || []).map((note, idx) => ({
        note,
        requestedAt: daysFromNow(-1 * (idx + 1)),
      }));

      const createdProj = await Project.create({
        user: user._id,
        client: createdClients[proj.clientIndex]._id,
        title: proj.title,
        category: proj.category || 'General',
        description: `${proj.title} edited for ${createdClients[proj.clientIndex].name}.`,
        deadline: daysFromNow(proj.daysOffset),
        price: proj.price,
        status: proj.status,
        progress: proj.progress || 0,
        paymentStatus: proj.status === 'paid' ? 'successful' : 'pending',
        paidAt: proj.status === 'paid' ? monthsAgo(proj.paidMonthsAgo || 0, 14) : null,
        editingSpecs: {
          expectedDuration: '4-6 minutes',
          format: 'MP4 (H.264)',
          resolution: '4K UHD',
          aspectRatio: proj.category === 'Instagram Reels' ? '9:16' : '16:9',
          style: 'Cinematic',
        },
        subtitleSpecs: {
          needed: proj.category === 'Instagram Reels',
          language: 'English',
          deliveryType: 'Burned-in',
        },
        revisions,
      });

      if (editor.email === 'ananya.reddy@editflow.demo' && proj.title === 'Wedding ceremony documentary cut') {
        snehaProject = createdProj;
      }

      if (proj.status === 'paid') {
        await Payment.create({
          user: user._id,
          project: createdProj._id,
          client: createdClients[proj.clientIndex]._id,
          recordedBy: user._id,
          invoiceNumber: `INV-${new Date().getFullYear()}-${String(createdProj._id).slice(-4).toUpperCase()}`,
          amount: createdProj.price,
          paymentType: 'full',
          method: 'upi',
          gateway: 'offline',
          status: 'successful',
          transactionRef: `UPI-${String(createdProj._id).slice(-6).toUpperCase()}`,
          notes: 'Settled via UPI transfer',
          paidAt: createdProj.paidAt || new Date(),
        });
      }
      totalProjects += 1;
    }

    console.log(
      `Seeded ${editor.name} (${editor.email}, admin): ${createdClients.length} clients, ${editor.projects.length} projects`
    );
  }

  // Create one demo client portal user linked to Ananya's client Sneha Kapoor.
  if (snehaClient && ananyaUser) {
    const clientPortalUser = await User.create({
      name: 'Sneha Kapoor',
      email: 'sneha.kapoor@editflow.demo',
      password: DEMO_PASSWORD,
      role: 'client',
      phone: snehaClient.phone,
      company: snehaClient.company,
    });

    snehaClient.accountUser = clientPortalUser._id;
    await snehaClient.save();

    await Activity.create([
      {
        user: ananyaUser._id,
        client: snehaClient._id,
        project: snehaProject ? snehaProject._id : null,
        title: 'Wedding ceremony color pass review',
        category: 'editing_deadline',
        date: daysFromNow(1),
        notes: 'Check lapel audio sync before exporting draft.',
      },
      {
        user: ananyaUser._id,
        client: snehaClient._id,
        title: 'Client payment reminder follow-up',
        category: 'payment_reminder',
        date: daysFromNow(3),
      },
    ]);

    await Notification.create([
      {
        recipient: ananyaUser._id,
        type: 'revision_requested',
        title: 'Revision notes logged',
        message: 'Sneha Kapoor requested lapel mic audio updates on Wedding ceremony documentary cut.',
        link: snehaProject ? `/projects/${snehaProject._id}` : '/projects',
      },
      {
        recipient: clientPortalUser._id,
        type: 'editing_started',
        title: 'Editing in progress',
        message: 'Ananya Reddy is actively editing Wedding ceremony documentary cut.',
        link: '/portal',
      },
    ]);

    await Availability.create({
      adminUser: ananyaUser._id,
      timezone: 'Asia/Kolkata',
      slotDurationMinutes: 30,
      workingDays: [1, 2, 3, 4, 5, 6],
      startHour: 10,
      endHour: 19,
      blockedDates: [],
    });

    const slotDate = daysFromNow(2).toISOString().slice(0, 10);
    const slot1Start = new Date(`${slotDate}T11:00:00+05:30`);
    const slot2Date = daysFromNow(4).toISOString().slice(0, 10);
    const slot2Start = new Date(`${slot2Date}T15:00:00+05:30`);

    await Appointment.create([
      {
        adminUser: ananyaUser._id,
        client: snehaClient._id,
        clientUser: clientPortalUser._id,
        project: snehaProject ? snehaProject._id : null,
        type: 'Wedding Film Discussion',
        meetingType: 'Online Video Call',
        startTime: slot1Start,
        endTime: new Date(slot1Start.getTime() + 30 * 60 * 1000),
        status: 'confirmed',
        contactName: snehaClient.name,
        contactEmail: snehaClient.email,
        contactPhone: snehaClient.phone,
        clientNotes: 'Review music selection for ceremony vows.',
      },
      {
        adminUser: ananyaUser._id,
        client: snehaClient._id,
        clientUser: clientPortalUser._id,
        type: 'Revision Discussion',
        meetingType: 'Phone Call',
        startTime: slot2Start,
        endTime: new Date(slot2Start.getTime() + 30 * 60 * 1000),
        status: 'pending',
        contactName: snehaClient.name,
        contactEmail: snehaClient.email,
        contactPhone: snehaClient.phone,
        clientNotes: 'Walk through final delivery timeline.',
      },
    ]);

    await Report.create({
      user: ananyaUser._id,
      generatedBy: ananyaUser._id,
      title: 'Quarterly Studio Revenue Snapshot',
      periodStart: monthsAgo(4, 1),
      periodEnd: new Date(),
      metrics: {
        summary: {
          totalProjects: 12,
          completedProjects: 4,
          activeProjects: 6,
          pendingProjects: 0,
          deliveredProjects: 2,
          totalRevenue: 94500,
          pendingPaymentsAmount: 199500,
          appointmentCount: 2,
          revisionCount: 11,
        },
      },
    });

    await PortfolioItem.create([
      {
        user: ananyaUser._id,
        title: 'Royal Udaipur Wedding Film',
        category: 'Wedding Cinematic Films',
        clientOrBrand: 'Kapoor Weddings',
        completionDate: monthsAgo(2, 18),
        duration: '06:45',
        editingStyle: 'Cinematic Film',
        mediaType: 'video',
        thumbnailUrl: '/portfolio/wedding-film.svg',
        description: '4K multi-cam highlight film with live vows mixing and warm tungsten color grading.',
        featured: true,
        isApproved: true,
      },
      {
        user: ananyaUser._id,
        title: 'Monsoon Bridal Lookbook Reel',
        category: 'Instagram Reels',
        clientOrBrand: 'Divya Bridal Studio',
        completionDate: monthsAgo(1, 20),
        duration: '00:42',
        editingStyle: 'Trending Social Media',
        mediaType: 'video',
        thumbnailUrl: '/portfolio/reel-edit.svg',
        description: 'Beat-matched 9:16 social cut with kinetic animated titles and clean skin-tone grade.',
        featured: true,
        isApproved: true,
      },
      {
        user: ananyaUser._id,
        title: 'Munnar Estate Travel Film',
        category: 'Travel Cinematics',
        clientOrBrand: 'WanderFrame Co.',
        completionDate: monthsAgo(3, 12),
        duration: '04:15',
        editingStyle: 'Documentary',
        mediaType: 'video',
        thumbnailUrl: '/portfolio/travel-cut.svg',
        description: 'Atmospheric drone and gimbal edit scored with custom ambient sound design.',
        featured: true,
        isApproved: true,
      },
      {
        user: ananyaUser._id,
        title: 'Menon Decor Launch Commercial',
        category: 'Product Advertisements',
        clientOrBrand: 'Menon Decor Studio',
        completionDate: monthsAgo(2, 5),
        duration: '01:10',
        editingStyle: 'Minimal',
        mediaType: 'video',
        thumbnailUrl: '/portfolio/product-ad.svg',
        description: 'Crisp studio lighting grade with product callout captions for festive campaign launch.',
        featured: false,
        isApproved: true,
      },
      {
        user: ananyaUser._id,
        title: 'Acoustic Night Concert Recap',
        category: 'Event Videos',
        clientOrBrand: 'Madras Acoustic Live',
        completionDate: monthsAgo(1, 8),
        duration: '03:20',
        editingStyle: 'Creative',
        mediaType: 'video',
        thumbnailUrl: '/portfolio/corporate-film.svg',
        description: 'Four-camera stage sync with mastered board audio and crowd reaction pacing.',
        featured: false,
        isApproved: true,
      },
      {
        user: ananyaUser._id,
        title: 'Kochi Sunset Bridal Color Grade',
        category: 'Color-Graded Photography',
        clientOrBrand: 'Nair Destination Films',
        completionDate: monthsAgo(0, 10),
        duration: 'Gallery Set',
        editingStyle: 'Film Look',
        mediaType: 'image',
        thumbnailUrl: '/portfolio/color-grade.svg',
        description: 'Matched Kodak 2383-inspired warm highlight roll-off across 40 reception stills.',
        featured: false,
        isApproved: true,
      },
      {
        user: ananyaUser._id,
        title: 'Internal Rough Cut Draft (Unapproved)',
        category: 'Corporate Films',
        clientOrBrand: 'Private Draft',
        completionDate: new Date(),
        duration: '02:00',
        editingStyle: 'Draft',
        mediaType: 'video',
        thumbnailUrl: '/portfolio/corporate-film.svg',
        description: 'Private draft not approved for public gallery display.',
        featured: false,
        isApproved: false,
      },
    ]);

    console.log('Seeded demo client portal login: sneha.kapoor@editflow.demo (role: client)');
  }

  console.log(`Total seeded: ${EDITORS.length} demo editors, 1 demo client account, ${totalClients} clients, ${totalProjects} projects.`);
  await mongoose.connection.close();
}

runSeed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
