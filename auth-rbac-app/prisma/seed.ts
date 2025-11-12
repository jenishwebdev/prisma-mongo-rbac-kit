import { PrismaClient } from '@prisma/client';
import process from 'node:process';
import { hashPassword } from '../src/lib/password';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  const mainAdminEmail = process.env.SEED_MAIN_ADMIN_EMAIL || 'admin@example.com';
  const mainAdminPassword = process.env.SEED_MAIN_ADMIN_PWD || 'admin123';
  const mainAdminUsername = process.env.SEED_MAIN_ADMIN_USERNAME || 'admin';

  // Seed roles with hierarchy
  const rolesToSeed = [
    {
      name: 'SUPER_ADMIN',
      description: 'Super administrator with unrestricted access',
      hierarchy: 100,
    },
    { name: 'ADMIN', description: 'Administrator with management capabilities', hierarchy: 80 },
    { name: 'MANAGER', description: 'Manager who can manage supervisors and users', hierarchy: 60 },
    { name: 'SUPERVISOR', description: 'Supervisor who can manage user roles', hierarchy: 40 },
    { name: 'USER', description: 'Standard authenticated user with basic access', hierarchy: 20 },
  ];

  console.log('📋 Seeding roles...');
  for (const roleData of rolesToSeed) {
    await prisma.role.upsert({
      where: { name: roleData.name },
      update: {
        description: roleData.description,
        hierarchy: roleData.hierarchy,
        isActive: true,
      },
      create: {
        name: roleData.name,
        description: roleData.description,
        hierarchy: roleData.hierarchy,
        isActive: true,
      },
    });
    console.log(`   ✅ Role: ${roleData.name} (hierarchy: ${roleData.hierarchy})`);
  }

  // Check if main admin already exists
  const existingAdmin = await prisma.user.findFirst({
    where: {
      OR: [{ email: mainAdminEmail }, { username: mainAdminUsername }],
    },
  });

  if (existingAdmin) {
    console.log('✅ Main admin user already exists:', existingAdmin.email);
    // Ensure SUPER_ADMIN present in roles array
    const newRoles = Array.from(new Set([...(existingAdmin.roles ?? []), 'SUPER_ADMIN']));
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: { roles: newRoles },
    });
    console.log('✅ Ensured SUPER_ADMIN present in roles array');
  } else {
    // Create main admin user
    const passwordHash = await hashPassword(mainAdminPassword);
    const mainAdmin = await prisma.user.create({
      data: {
        email: mainAdminEmail,
        username: mainAdminUsername,
        name: 'Main Administrator',
        passwordHash,
        roles: ['SUPER_ADMIN'],
      },
    });
    console.log('✅ Created main admin user:', mainAdmin.email);
  }

  console.log('✅ Seed completed!');
  console.log(`📧 Main admin email: ${mainAdminEmail}`);
  console.log(`👤 Main admin username: ${mainAdminUsername}`);
  console.log(`🔑 Main admin password: ${mainAdminPassword}`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
