import { PrismaClient, WasteType } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const prisma = new PrismaClient();

async function main() {
  const bcryptRounds = Number(process.env.BCRYPT_ROUNDS || 10);
  const seedPassword = process.env.SEED_PASSWORD ?? (process.env.NODE_ENV === 'production' ? '' : 'password123');
  if (seedPassword.length < 8) throw new Error('Set SEED_PASSWORD to at least eight characters before seeding.');
  const passwordHash = await bcrypt.hash(seedPassword, bcryptRounds);

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'nmc-nashik' },
    update: {},
    create: {
      slug: 'nmc-nashik',
      name: 'Nashik Municipal Corporation',
      city: 'Nashik',
      state: 'Maharashtra',
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenant.id}, true)`;

    // Seed Users
    const seedUsers = [
      {
        name: 'Priya Deshmukh',
        email: 'priya.deshmukh@nashik.example',
        phone: '+91 98230 11204',
        role: 'CITIZEN' as const,
        scope: 'Ward 04 · Ramkund Gate',
        status: 'ACTIVE' as const,
      },
      {
        name: 'Rajesh Kulkarni',
        email: 'rajesh.kulkarni@nmc.gov.in',
        phone: '+91 98221 44010',
        role: 'SUPERVISOR' as const,
        scope: 'Zone A (Wards 01–12)',
        status: 'ACTIVE' as const,
      },
      {
        name: 'Santosh Pawar',
        email: 'santosh.pawar@nmc.gov.in',
        phone: '+91 98234 55001',
        role: 'DRIVER' as const,
        scope: 'DRV-104 · MH-15-GV-4821',
        driverCode: 'DRV-104',
        vehicleNumber: 'MH-15-GV-4821',
        status: 'ACTIVE' as const,
      },
      {
        name: 'Mahesh Shinde',
        email: 'mahesh.shinde@nmc.gov.in',
        phone: '+91 98234 55008',
        role: 'DRIVER' as const,
        scope: 'DRV-112 · MH-15-GV-5104',
        driverCode: 'DRV-112',
        vehicleNumber: 'MH-15-GV-5104',
        status: 'ACTIVE' as const,
      },
      {
        name: 'Vikram More',
        email: 'vikram.more@nmc.gov.in',
        phone: '+91 98234 55015',
        role: 'DRIVER' as const,
        scope: 'DRV-109 · Unassigned',
        driverCode: 'DRV-109',
        status: 'INACTIVE' as const,
      },
      {
        name: 'Sunita Jadhav',
        email: 'sunita.jadhav@nmc.gov.in',
        phone: '+91 98220 90001',
        role: 'ADMIN' as const,
        scope: 'Municipal Admin · NMC',
        status: 'ACTIVE' as const,
      },
    ];

    const userMap = new Map<string, string>();
    for (const u of seedUsers) {
      const record = await tx.user.upsert({
        where: { tenantId_email: { tenantId: tenant.id, email: u.email } },
        update: {},
        create: {
          tenantId: tenant.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          passwordHash,
          role: u.role,
          scope: u.scope,
          driverCode: u.driverCode,
          vehicleNumber: u.vehicleNumber,
          status: u.status,
        },
      });
      userMap.set(u.email, record.id);
    }

    // Seed Wards & Areas
    const seedWards = [
      {
        code: 'Ward 04',
        name: 'Panchavati',
        zone: 'Zone A',
        areas: ['Ramkund Gate', 'Makhmalabad', 'Panchavati Karanja'],
      },
      {
        code: 'Ward 07',
        name: 'Satpur',
        zone: 'Zone A',
        areas: ['College Road', 'MIDC', 'Ashok Nagar'],
      },
      {
        code: 'Ward 12',
        name: 'Cidco',
        zone: 'Zone A',
        areas: ['Trimurti Chowk', 'Uttam Nagar', 'Pawan Nagar'],
      },
      {
        code: 'Ward 02',
        name: 'Nashik Road',
        zone: 'Zone B',
        areas: ['Bitco Point', 'Jail Road', 'Upnagar'],
      },
      {
        code: 'Ward 09',
        name: 'Gangapur Road',
        zone: 'Zone A',
        areas: ['Jehan Circle', 'Serene Meadows', 'Anandwalli'],
      },
    ];

    for (const w of seedWards) {
      const ward = await tx.ward.upsert({
        where: { tenantId_code: { tenantId: tenant.id, code: w.code } },
        update: {},
        create: {
          tenantId: tenant.id,
          code: w.code,
          name: w.name,
          zone: w.zone,
        },
      });
      for (const areaName of w.areas) {
        await tx.area.upsert({
          where: {
            tenantId_wardId_name: { tenantId: tenant.id, wardId: ward.id, name: areaName },
          },
          update: {},
          create: {
            tenantId: tenant.id,
            wardId: ward.id,
            name: areaName,
          },
        });
      }
    }

    // Seed Waste Categories
    const seedCategories: Array<{
      key: string;
      label: string;
      defaultWasteType: WasteType;
    }> = [
      { key: 'other', label: 'Other waste issue', defaultWasteType: 'DRY' },
      { key: 'overflow', label: 'Overflowing Community Bin', defaultWasteType: 'DRY' },
      { key: 'missed', label: 'Missed Door-to-Door Pickup', defaultWasteType: 'WET' },
      { key: 'dumping', label: 'Illegal Open Dumping', defaultWasteType: 'DRY' },
      { key: 'drain', label: 'Blocked Drain', defaultWasteType: 'WET' },
      { key: 'animal', label: 'Biomedical Hazard & Sanitization', defaultWasteType: 'HOSPITAL' },
      { key: 'debris', label: 'Construction & Demolition Debris', defaultWasteType: 'CD_WASTE' },
    ];

    for (const c of seedCategories) {
      await tx.wasteCategory.upsert({
        where: { tenantId_key: { tenantId: tenant.id, key: c.key } },
        update: {},
        create: {
          tenantId: tenant.id,
          key: c.key,
          label: c.label,
          defaultWasteType: c.defaultWasteType,
        },
      });
    }

    // Seed Vehicles
    const seedVehicles = [
      { registration: 'MH-15-GV-4821', type: 'Tipper Truck', zone: 'Zone A', status: 'ACTIVE' as const },
      { registration: 'MH-15-GV-5104', type: 'Compactor', zone: 'Zone A', status: 'ACTIVE' as const },
      { registration: 'MH-15-GV-3910', type: 'Tipper Truck', zone: 'Zone A', status: 'MAINTENANCE' as const },
    ];
    for (const v of seedVehicles) {
      await tx.vehicle.upsert({
        where: {
          tenantId_registration: { tenantId: tenant.id, registration: v.registration },
        },
        update: {},
        create: {
          tenantId: tenant.id,
          registration: v.registration,
          type: v.type,
          zone: v.zone,
          status: v.status,
        },
      });
    }

    // Demo fleet registrations are placeholders for an approved municipal fleet.
    for (const pickup of [
      { registration: 'DEMO-WET-01', type: 'Wet waste collection', windowIst: '07:30 – 08:15' },
      { registration: 'DEMO-DRY-01', type: 'Dry waste collection', windowIst: '09:00 – 09:45' },
    ]) {
      await tx.vehicle.upsert({
        where: { tenantId_registration: { tenantId: tenant.id, registration: pickup.registration } },
        create: { tenantId: tenant.id, registration: pickup.registration, type: pickup.type, zone: 'Zone A', status: 'INACTIVE' },
        update: {},
      });
      const schedule = await tx.collectionSchedule.findFirst({
        where: { tenantId: tenant.id, vehicleReg: pickup.registration },
      });
      if (!schedule) await tx.collectionSchedule.create({
        data: { tenantId: tenant.id, vehicleReg: pickup.registration, wardArea: 'Ward 04 · Ramkund Gate',
          windowIst: pickup.windowIst, frequency: pickup.type, status: 'INACTIVE' },
      });
    }

    // Seed Collection Schedules if none exist
    const existingSchedules = await tx.collectionSchedule.count({ where: { tenantId: tenant.id, vehicleReg: { notIn: ['DEMO-WET-01', 'DEMO-DRY-01'] } } });
    if (existingSchedules === 0) {
      await tx.collectionSchedule.createMany({
        data: [
          {
            tenantId: tenant.id,
            wardArea: 'Ward 04 · Ramkund Gate',
            windowIst: '07:30 – 08:15',
            frequency: 'Daily (Wet & Dry Waste)',
            vehicleReg: 'MH-15-GV-4821',
          },
          {
            tenantId: tenant.id,
            wardArea: 'Ward 07 · College Road',
            windowIst: '08:30 – 09:30',
            frequency: 'Daily (Wet & Dry Waste)',
            vehicleReg: 'MH-15-GV-5104',
          },
          {
            tenantId: tenant.id,
            wardArea: 'Ward 12 · Trimurti Chowk',
            windowIst: '09:45 – 10:45',
            frequency: 'Daily (Wet & Dry Waste)',
            vehicleReg: 'MH-15-GV-4821',
          },
        ],
      });
    }

    // Seed Vehicle Routes if none exist
    const existingRoutes = await tx.vehicleRoute.count({ where: { tenantId: tenant.id } });
    if (existingRoutes === 0) {
      await tx.vehicleRoute.create({
        data: {
          tenantId: tenant.id,
          routeCode: 'NMC-R04',
          wardArea: 'Ward 04 · Ramkund Gate',
          wardName: 'Ward 04 — Panchavati',
          windowIst: '07:30 – 08:15',
          frequency: 'Daily (Wet & Dry Waste)',
          vehicleReg: 'MH-15-GV-4821',
          vehicleType: 'Tipper Truck',
          driverName: 'Santosh Pawar',
          driverPhone: '+91 98234 55001',
          wasteType: 'Wet Waste (Organic) & Dry Waste',
          currentStopIndex: 2,
          currentLat: 19.9998,
          currentLng: 73.7911,
          etaMinutesToNext: 4,
          delayMinutes: 0,
          speedKmh: 18,
          lastPingIst: '07:51 IST',
          stops: {
            create: [
              {
                tenantId: tenant.id,
                stopOrder: 0,
                stopName: 'NMC Zone A Yard',
                landmark: 'Panchavati Depot Gate',
                scheduledTimeIst: '07:20',
                etaTimeIst: '07:20',
                coords: '20.0048° N, 73.7942° E',
                lat: 20.0048,
                lng: 73.7942,
                qrStopCode: 'NMC-QR-W04-01',
                visitedAtIst: '07:20 IST',
                visitedByDriver: 'Santosh Pawar',
              },
              {
                tenantId: tenant.id,
                stopOrder: 1,
                stopName: 'Panchavati Karanja',
                landmark: 'Near Citilinc Bus Stand',
                scheduledTimeIst: '07:30',
                etaTimeIst: '07:30',
                coords: '20.0021° N, 73.7924° E',
                lat: 20.0021,
                lng: 73.7924,
                qrStopCode: 'NMC-QR-W04-02',
                visitedAtIst: '07:31 IST',
                visitedByDriver: 'Santosh Pawar',
              },
              {
                tenantId: tenant.id,
                stopOrder: 2,
                stopName: 'Kalaram Mandir East',
                landmark: 'Sita Gumpha Road Corner',
                scheduledTimeIst: '07:42',
                etaTimeIst: '07:42',
                coords: '19.9998° N, 73.7911° E',
                lat: 19.9998,
                lng: 73.7911,
                qrStopCode: 'NMC-QR-W04-03',
                visitedAtIst: '07:42 IST',
                visitedByDriver: 'Santosh Pawar',
              },
              {
                tenantId: tenant.id,
                stopOrder: 3,
                stopName: 'Ramkund Gate',
                landmark: 'Godavari Ghat Parking',
                scheduledTimeIst: '07:55',
                etaTimeIst: '07:55',
                coords: '19.9975° N, 73.7898° E',
                lat: 19.9975,
                lng: 73.7898,
                qrStopCode: 'NMC-QR-W04-04',
              },
              {
                tenantId: tenant.id,
                stopOrder: 4,
                stopName: 'Makhmalabad Naka',
                landmark: 'Peth Road Junction',
                scheduledTimeIst: '08:15',
                etaTimeIst: '08:15',
                coords: '20.0091° N, 73.7845° E',
                lat: 20.0091,
                lng: 73.7845,
                qrStopCode: 'NMC-QR-W04-05',
              },
            ],
          },
        },
      });
    }

    // Seed sample complaint if none exist
    const existingComplaints = await tx.complaint.count({ where: { tenantId: tenant.id } });
    const citizenId = userMap.get('priya.deshmukh@nashik.example');
    if (existingComplaints === 0 && citizenId) {
      await tx.complaint.create({
        data: {
          tenantId: tenant.id,
          reference: 'NMC-2026-04182',
          citizenId,
          wardLabel: 'Ward 04 — Panchavati',
          areaLabel: 'Ramkund Gate',
          zone: 'Zone A',
          categoryKey: 'overflow',
          categoryLabel: 'Overflowing Community Bin',
          wasteType: 'DRY',
          title: 'Overflowing community bin',
          description:
            'Community dry waste bin near Ramkund Gate has been overflowing since morning; paper & plastic bags spilling onto pedestrian footpath.',
          latitude: 19.9975,
          longitude: 73.7898,
          priority: 'Medium',
          status: 'SUBMITTED',
          statusHistory: {
            create: {
              tenantId: tenant.id,
              previousStatus: null,
              newStatus: 'SUBMITTED',
              statusLabel: 'SUBMITTED',
              tone: 'outline',
              description: 'Complaint logged by citizen Priya Deshmukh.',
              actorId: citizenId,
              actorName: 'Priya Deshmukh',
              actorRole: 'CITIZEN',
            },
          },
        },
      });
    }
  }, { timeout: 120_000 });

  console.log(`Seeded Swachh Track tenant "${tenant.name}" (${tenant.slug}).`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
