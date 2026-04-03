import { PrismaClient, NodeType, NodeStatus, AlertSeverity, UserRole } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';

const connectionString = process.env.DATABASE_URL || 'postgresql://renat@localhost:5432/heatops';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter } as any);

function randomBetween(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

const boilers = [
  { name: 'Котельня №1', lat: 50.4601, lng: 30.5080, address: 'вул. Артема, 52, Київ', capacity: 12.5 },
  { name: 'Котельня №2', lat: 50.4450, lng: 30.5350, address: 'вул. Велика Васильківська, 100, Київ', capacity: 15.0 },
  { name: 'Котельня №3', lat: 50.4320, lng: 30.5120, address: 'вул. Голосіївська, 10, Київ', capacity: 10.0 },
  { name: 'Котельня №4', lat: 50.4700, lng: 30.5500, address: 'вул. Гетьмана, 1, Київ', capacity: 18.0 },
];

const buildings = [
  // Boiler 1 area
  { name: 'Будинок Артема, 48', lat: 50.4585, lng: 30.5060, address: 'вул. Артема, 48', capacity: 2800, boilerIdx: 0 },
  { name: 'Будинок Артема, 56', lat: 50.4615, lng: 30.5100, address: 'вул. Артема, 56', capacity: 3200, boilerIdx: 0 },
  { name: 'Будинок Дорогожицька, 3', lat: 50.4620, lng: 30.5050, address: 'вул. Дорогожицька, 3', capacity: 2100, boilerIdx: 0 },
  { name: 'Будинок Дорогожицька, 7', lat: 50.4630, lng: 30.5090, address: 'вул. Дорогожицька, 7', capacity: 1900, boilerIdx: 0 },
  { name: 'Будинок Пугачова, 11', lat: 50.4570, lng: 30.5120, address: 'вул. Пугачова, 11', capacity: 2500, boilerIdx: 0 },
  // Boiler 2 area
  { name: 'Будинок Велика Васильківська, 95', lat: 50.4435, lng: 30.5330, address: 'вул. Велика Васильківська, 95', capacity: 3100, boilerIdx: 1 },
  { name: 'Будинок Велика Васильківська, 105', lat: 50.4465, lng: 30.5370, address: 'вул. Велика Васильківська, 105', capacity: 2800, boilerIdx: 1 },
  { name: 'Будинок Антоновича, 15', lat: 50.4440, lng: 30.5380, address: 'вул. Антоновича, 15', capacity: 2200, boilerIdx: 1 },
  { name: 'Будинок Антоновича, 21', lat: 50.4455, lng: 30.5395, address: 'вул. Антоновича, 21', capacity: 1800, boilerIdx: 1 },
  { name: 'Будинок Жилянська, 68', lat: 50.4470, lng: 30.5310, address: 'вул. Жилянська, 68', capacity: 2900, boilerIdx: 1 },
  // Boiler 3 area
  { name: 'Будинок Голосіївська, 6', lat: 50.4305, lng: 30.5100, address: 'вул. Голосіївська, 6', capacity: 2400, boilerIdx: 2 },
  { name: 'Будинок Голосіївська, 14', lat: 50.4335, lng: 30.5140, address: 'вул. Голосіївська, 14', capacity: 2100, boilerIdx: 2 },
  { name: 'Будинок Ломоносова, 30', lat: 50.4310, lng: 30.5080, address: 'вул. Ломоносова, 30', capacity: 3300, boilerIdx: 2 },
  { name: 'Будинок Ломоносова, 38', lat: 50.4295, lng: 30.5065, address: 'вул. Ломоносова, 38', capacity: 2700, boilerIdx: 2 },
  { name: 'Будинок Саксаганського, 40', lat: 50.4340, lng: 30.5155, address: 'вул. Саксаганського, 40', capacity: 1950, boilerIdx: 2 },
  // Boiler 4 area
  { name: 'Будинок Гетьмана, 6', lat: 50.4685, lng: 30.5480, address: 'вул. Гетьмана, 6', capacity: 3500, boilerIdx: 3 },
  { name: 'Будинок Гетьмана, 12', lat: 50.4715, lng: 30.5520, address: 'вул. Гетьмана, 12', capacity: 2800, boilerIdx: 3 },
  { name: 'Будинок Довженка, 3', lat: 50.4720, lng: 30.5460, address: 'вул. Довженка, 3', capacity: 2300, boilerIdx: 3 },
  { name: 'Будинок Довженка, 9', lat: 50.4705, lng: 30.5445, address: 'вул. Довженка, 9', capacity: 3100, boilerIdx: 3 },
  { name: 'Будинок Заводська, 5', lat: 50.4695, lng: 30.5530, address: 'вул. Заводська, 5', capacity: 2600, boilerIdx: 3 },
];

async function main() {
  console.log('Clearing existing data...');
  await prisma.alert.deleteMany();
  await prisma.telemetry.deleteMany();
  await prisma.connection.deleteMany();
  await prisma.node.deleteMany();

  console.log('Seeding boilers...');
  const createdBoilers = await Promise.all(
    boilers.map((b) =>
      prisma.node.create({
        data: {
          name: b.name,
          type: NodeType.BOILER,
          lat: b.lat,
          lng: b.lng,
          address: b.address,
          capacity: b.capacity,
          status: NodeStatus.NORMAL,
        },
      }),
    ),
  );

  console.log('Seeding buildings...');
  const createdBuildings = await Promise.all(
    buildings.map((b) =>
      prisma.node.create({
        data: {
          name: b.name,
          type: NodeType.BUILDING,
          lat: b.lat,
          lng: b.lng,
          address: b.address,
          capacity: b.capacity,
          status: NodeStatus.NORMAL,
        },
      }),
    ),
  );

  console.log('Seeding connections...');
  const connections = buildings.map((b, i) => ({
    fromNodeId: createdBoilers[b.boilerIdx].id,
    toNodeId: createdBuildings[i].id,
  }));
  await prisma.connection.createMany({ data: connections });

  console.log('Seeding 24h telemetry history...');
  const now = new Date();
  const telemetryRecords: {
    nodeId: string;
    temperature: number;
    pressure: number;
    load: number;
    timestamp: Date;
  }[] = [];

  const intervals = 96; // 24h / 15min
  for (let i = intervals; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 15 * 60 * 1000);

    for (const boiler of createdBoilers) {
      telemetryRecords.push({
        nodeId: boiler.id,
        temperature: randomBetween(70, 85),
        pressure: randomBetween(4, 6),
        load: randomBetween(60, 80),
        timestamp,
      });
    }

    for (const building of createdBuildings) {
      telemetryRecords.push({
        nodeId: building.id,
        temperature: randomBetween(20, 24),
        pressure: randomBetween(2, 3),
        load: randomBetween(40, 60),
        timestamp,
      });
    }
  }

  // Insert in batches to avoid hitting limits
  const batchSize = 500;
  for (let i = 0; i < telemetryRecords.length; i += batchSize) {
    await prisma.telemetry.createMany({ data: telemetryRecords.slice(i, i + batchSize) });
  }

  console.log(`✅ Seeded:`);
  console.log(`   ${createdBoilers.length} boilers`);
  console.log(`   ${createdBuildings.length} buildings`);
  console.log(`   ${connections.length} connections`);
  console.log(`   ${telemetryRecords.length} telemetry records`);
}

async function seedUsers() {
  console.log('Seeding users...');

  const users = [
    { email: 'admin@heatops.ua',    password: 'admin123', firstName: 'Адмін',  lastName: 'Системний',  role: UserRole.ADMIN,    position: 'Системний адміністратор' },
    { email: 'engineer@heatops.ua', password: 'eng123',   firstName: 'Олена',  lastName: 'Коваленко',  role: UserRole.ENGINEER, position: 'Головний інженер' },
    { email: 'operator@heatops.ua', password: 'oper123',  firstName: 'Іван',   lastName: 'Шевченко',   role: UserRole.OPERATOR, position: 'Оператор зміни' },
    { email: 'viewer@heatops.ua',   password: 'view123',  firstName: 'Марія',  lastName: 'Бондар',     role: UserRole.VIEWER,   position: 'Аналітик' },
  ];

  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash, firstName: u.firstName, lastName: u.lastName, role: u.role, position: u.position },
      create: { email: u.email, passwordHash, firstName: u.firstName, lastName: u.lastName, role: u.role, position: u.position },
    });
    console.log(`   ✓ ${u.email} (${u.role})`);
  }
}

main()
  .then(() => seedUsers())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
