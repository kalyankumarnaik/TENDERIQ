import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient, SubscriptionTier, UserRoleCode, IngestionMethod, TenderStatus, VerificationStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { TENDER_CATEGORIES } from '@tenderiq/config';

const rootEnvPath = path.resolve(__dirname, '../../.env');
if (fs.existsSync(rootEnvPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(rootEnvPath);
}

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding TenderIQ database (clearly labeled development & demo records)...');

  // 1. Seed Roles
  const roles = Object.values(UserRoleCode);
  for (const code of roles) {
    await prisma.role.upsert({
      where: { code },
      update: {},
      create: {
        code,
        name: code.replace(/_/g, ' '),
        description: `System role for ${code}`,
        isSystem: true,
      },
    });
  }

  // 2. Seed Tender Categories (27 core categories)
  for (let i = 0; i < TENDER_CATEGORIES.length; i++) {
    const cat = TENDER_CATEGORIES[i];
    await prisma.tenderCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: i + 1 },
      create: {
        name: cat.name,
        slug: cat.slug,
        sortOrder: i + 1,
        description: `Procurement opportunities in ${cat.name}`,
        classificationRule: { keywords: cat.name.toLowerCase().split(' ') },
      },
    });
  }

  // 3. Seed Subscription Plans (Configurable hypothesis pricing)
  const plans = [
    {
      tier: SubscriptionTier.FREE,
      name: 'Free',
      monthlyPriceInr: 0,
      annualPriceInr: 0,
      description: 'Essential tender search and deadline tracking for getting started.',
      aiMonthlyQuota: 5,
      maxSavedTenders: 15,
      maxTeamMembers: 1,
      features: {
        search: 'Basic keyword & state search',
        aiAnalysis: '5 AI document analyses / month',
        savedTenders: 'Up to 15 saved tenders',
        deadlines: 'Basic deadline calendar',
      },
    },
    {
      tier: SubscriptionTier.STARTER,
      name: 'Starter',
      monthlyPriceInr: 499,
      annualPriceInr: 4990,
      description: 'AI eligibility checks, recommendations, and alerts for growing MSMEs.',
      aiMonthlyQuota: 30,
      maxSavedTenders: 100,
      maxTeamMembers: 2,
      features: {
        search: 'Advanced filters + semantic search',
        aiAnalysis: '30 AI analyses & eligibility checks / month',
        alerts: 'Saved search & corrigendum email alerts',
        recommendations: 'Personalized tender recommendations',
      },
    },
    {
      tier: SubscriptionTier.PROFESSIONAL,
      name: 'Professional',
      monthlyPriceInr: 1499,
      annualPriceInr: 14990,
      description: 'Complete bid execution suite with calculator, BOQ, proposals, and vault.',
      aiMonthlyQuota: 150,
      maxSavedTenders: 500,
      maxTeamMembers: 5,
      features: {
        bidTools: 'Smart Bid Calculator, BOQ XLSX import/export & Proposal Builder',
        vault: 'Secure Document Vault with expiry tracking',
        analytics: 'Advanced procurement & bid analytics',
        aiAnalysis: '150 AI analyses & RAG Q&A / month',
      },
    },
    {
      tier: SubscriptionTier.BUSINESS,
      name: 'Business',
      monthlyPriceInr: 4999,
      annualPriceInr: 49990,
      description: 'Multi-user organization workspace with suppliers, RFQs, and contracts.',
      aiMonthlyQuota: 600,
      maxSavedTenders: 2500,
      maxTeamMembers: 25,
      features: {
        collaboration: 'Team roles, tasks, approval workflows & audit logs',
        supplyChain: 'Supplier management & private RFQ workflows',
        contracts: 'Post-award contract & financial tracking',
        apiAccess: 'Developer API access (rate-limited)',
      },
    },
    {
      tier: SubscriptionTier.ENTERPRISE,
      name: 'Enterprise',
      monthlyPriceInr: 0,
      annualPriceInr: 0,
      isCustom: true,
      description: 'Custom deployment, dedicated limits, SSO/security controls & authorized feeds.',
      aiMonthlyQuota: 5000,
      maxSavedTenders: 50000,
      maxTeamMembers: 500,
      features: {
        custom: 'Custom pricing & negotiated AI/API quotas',
        integrations: 'Custom ERP & authorized procurement feed adapters',
        support: 'Dedicated onboarding & compliance support',
      },
    },
  ];

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { tier: plan.tier },
      update: plan,
      create: plan,
    });
  }

  // 4. Seed Procurement Sources (Real portal references + Manual + Demo)
  const sources = [
    {
      code: 'MANUAL_UPLOAD',
      name: 'Manual Tender & Document Upload',
      baseUrl: 'https://tenderiq.local/upload',
      ingestionMethod: IngestionMethod.MANUAL_UPLOAD,
      adapterClass: 'ManualUploadAdapter',
      isEnabled: true,
      requiresApiKey: false,
      termsNotes: 'User-uploaded authorized tender documents and NITs.',
    },
    {
      code: 'CSV_IMPORT',
      name: 'Authorized CSV/JSON Import',
      baseUrl: 'https://tenderiq.local/import',
      ingestionMethod: IngestionMethod.CSV_IMPORT,
      adapterClass: 'CsvImportAdapter',
      isEnabled: true,
      requiresApiKey: false,
      termsNotes: 'Structured CSV/JSON import from authorized exports.',
    },
    {
      code: 'CPPP_REFERENCE',
      name: 'Central Public Procurement Portal (Official Reference)',
      baseUrl: 'https://eprocure.gov.in/',
      ingestionMethod: IngestionMethod.AUTHORIZED_API,
      adapterClass: 'AuthorizedPartnerApiAdapter',
      isEnabled: false,
      requiresApiKey: true,
      termsNotes: 'No open public REST API. Requires authorized data license or manual NIT upload.',
    },
    {
      code: 'GEM_REFERENCE',
      name: 'Government e-Marketplace (Official Reference)',
      baseUrl: 'https://gem.gov.in/',
      ingestionMethod: IngestionMethod.AUTHORIZED_API,
      adapterClass: 'AuthorizedPartnerApiAdapter',
      isEnabled: false,
      requiresApiKey: true,
      termsNotes: 'Enterprise API restricted to authorized GeM partners. Manual bid PDF upload supported.',
    },
    {
      code: 'IREPS_REFERENCE',
      name: 'Indian Railways E-Procurement System (Official Reference)',
      baseUrl: 'https://www.ireps.gov.in/',
      ingestionMethod: IngestionMethod.AUTHORIZED_API,
      adapterClass: 'AuthorizedPartnerApiAdapter',
      isEnabled: false,
      requiresApiKey: true,
      termsNotes: 'No public REST feed. Use official portal search and upload NITs manually.',
    },
    {
      code: 'AP_EPROCUREMENT_REF',
      name: 'Andhra Pradesh eProcurement Portal (Official Reference)',
      baseUrl: 'https://tender.apeprocurement.gov.in/',
      ingestionMethod: IngestionMethod.AUTHORIZED_API,
      adapterClass: 'AuthorizedPartnerApiAdapter',
      isEnabled: false,
      requiresApiKey: true,
      termsNotes: 'No public REST feed. Manual upload supported.',
    },
    {
      code: 'DEMO_SEED',
      name: 'TenderIQ Demonstration Dataset (Sample Only)',
      baseUrl: 'https://tenderiq.local/demo-dataset',
      ingestionMethod: IngestionMethod.DEMO_SEED,
      adapterClass: 'DemoSeedAdapter',
      isEnabled: true,
      requiresApiKey: false,
      termsNotes: 'DEMONSTRATION DATA ONLY — Synthetic sample tenders for evaluation and testing.',
    },
  ];

  for (const src of sources) {
    await prisma.procurementSource.upsert({
      where: { code: src.code },
      update: src,
      create: src,
    });
  }

  // 5. Seed Feature Flags
  const flags = [
    { key: 'ai_rag_assistant', description: 'Enable RAG AI Tender Assistant', isEnabled: true },
    { key: 'business_marketplace', description: 'Enable Business Partner Marketplace', isEnabled: true },
    { key: 'consultant_marketplace', description: 'Enable Consultant Marketplace', isEnabled: true },
    { key: 'razorpay_checkout', description: 'Enable Razorpay billing checkout', isEnabled: true },
    { key: 'developer_api', description: 'Enable scoped Developer API keys', isEnabled: true },
  ];
  for (const flag of flags) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      update: flag,
      create: flag,
    });
  }

  // 6. Seed Demo Users & Organizations (dev accounts only)
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo database seeding is disabled in production.');
  }
  const configuredSeedPassword = process.env.DEMO_SEED_PASSWORD;
  const effectiveDemoPassword = configuredSeedPassword || crypto.randomBytes(12).toString('base64url');
  if (!configuredSeedPassword) {
    console.log(`Generated ephemeral dev seed password for demo accounts: ${effectiveDemoPassword}`);
  }
  const devPasswordHash = await argon2.hash(effectiveDemoPassword);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@tenderiq.demo' },
    update: {},
    create: {
      email: 'admin@tenderiq.demo',
      passwordHash: devPasswordHash,
      role: UserRoleCode.SUPER_ADMIN,
      isEmailVerified: true,
      profile: {
        create: {
          fullName: 'Platform Super Admin (Demo)',
          designation: 'Platform Operations',
        },
      },
    },
  });

  const bizUser = await prisma.user.upsert({
    where: { email: 'bidder@tenderiq.demo' },
    update: {},
    create: {
      email: 'bidder@tenderiq.demo',
      passwordHash: devPasswordHash,
      role: UserRoleCode.ORG_ADMIN,
      isEmailVerified: true,
      profile: {
        create: {
          fullName: 'Aarav Mehta (Demo Bidder)',
          designation: 'Managing Director',
          phone: '+91-9800000001',
        },
      },
    },
  });

  const consultantUser = await prisma.user.upsert({
    where: { email: 'consultant@tenderiq.demo' },
    update: {},
    create: {
      email: 'consultant@tenderiq.demo',
      passwordHash: devPasswordHash,
      role: UserRoleCode.TENDER_CONSULTANT,
      isEmailVerified: true,
      profile: {
        create: {
          fullName: 'Priya Nair (Demo Consultant)',
          designation: 'Senior Procurement Advisor',
        },
      },
    },
  });

  const demoOrg = await prisma.organization.upsert({
    where: { slug: 'apex-infra-tech-demo' },
    update: {},
    create: {
      name: 'Apex Infra & Tech Solutions Pvt Ltd (Demo)',
      slug: 'apex-infra-tech-demo',
      isVerified: false,
      members: {
        create: {
          userId: bizUser.id,
          role: UserRoleCode.ORG_ADMIN,
          department: 'Bid Management',
        },
      },
      businessProfile: {
        create: {
          businessName: 'Apex Infra & Tech Solutions Pvt Ltd (Demo)',
          businessType: 'Private Limited Company (MSME)',
          industry: 'Information Technology & Smart Infrastructure',
          registeredLocation: 'Bengaluru, Karnataka',
          operatingLocations: ['Karnataka', 'Maharashtra', 'Tamil Nadu', 'Delhi'],
          yearEstablished: 2018,
          employeeCount: 85,
          yearsOfExperience: 8,
          servicesOffered: ['Cloud Migration', 'Smart Street Lighting', 'Solar Microgrids', 'Cybersecurity Audit'],
          productCategories: ['Information Technology', 'Solar Energy', 'Cybersecurity'],
          preferredCategories: ['information-technology', 'software-development', 'solar-energy', 'cybersecurity'],
          preferredStates: ['Karnataka', 'Maharashtra', 'Delhi'],
          preferredMinValue: 2500000,
          preferredMaxValue: 150000000,
          technicalCapabilities: 'ISO 27001 & ISO 9001 certified system integrator with municipal IoT deployment experience.',
          verificationStatus: VerificationStatus.SELF_DECLARED,
          isMarketplaceListed: true,
          registrations: {
            create: [
              {
                registrationType: 'GST',
                registrationNumber: '29DEMO0000A1Z5',
                verificationStatus: VerificationStatus.SELF_DECLARED,
              },
              {
                registrationType: 'UDYAM',
                registrationNumber: 'UDYAM-KR-03-0000001',
                verificationStatus: VerificationStatus.SELF_DECLARED,
              },
            ],
          },
          certifications: {
            create: [
              {
                name: 'ISO 9001:2015 Quality Management',
                issuer: 'BIS / Accredited Body',
                verificationStatus: VerificationStatus.SELF_DECLARED,
              },
              {
                name: 'ISO/IEC 27001:2022 Information Security',
                issuer: 'Accredited Registrar',
                verificationStatus: VerificationStatus.SELF_DECLARED,
              },
            ],
          },
          financials: {
            create: [
              { financialYear: '2023-24', annualTurnoverInr: 42000000, netWorthInr: 12500000, isAudited: true },
              { financialYear: '2024-25', annualTurnoverInr: 58500000, netWorthInr: 18000000, isAudited: true },
            ],
          },
          projects: {
            create: [
              {
                projectTitle: 'Municipal Smart LED & SCADA Monitoring (Demo Project)',
                clientName: 'Sample Urban Local Body',
                clientType: 'Government',
                sector: 'Smart Infrastructure',
                location: 'Karnataka',
                contractValueInr: 32000000,
                scopeSummary: 'Supply, installation, and 3-year O&M of 4,500 smart luminaires.',
              },
            ],
          },
        },
      },
    },
  });

  // Assign Professional Plan to Demo Org
  const proPlan = await prisma.subscriptionPlan.findUnique({ where: { tier: SubscriptionTier.PROFESSIONAL } });
  if (proPlan) {
    const existingSub = await prisma.subscription.findFirst({ where: { organizationId: demoOrg.id } });
    if (!existingSub) {
      await prisma.subscription.create({
        data: {
          organizationId: demoOrg.id,
          planId: proPlan.id,
          status: 'ACTIVE',
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    }
  }

  // Seed Consultant profile
  await prisma.consultant.upsert({
    where: { userId: consultantUser.id },
    update: {},
    create: {
      userId: consultantUser.id,
      headline: 'GeM, CPPP & State eProcurement Bid Compliance Advisor (Demo)',
      bio: 'Assists MSMEs and engineering contractors with NIT eligibility review, BOQ structuring, and technical bid compliance.',
      specializations: ['CPPP Compliance', 'GeM Bid Participation', 'BOQ & Costing Review'],
      yearsExperience: 11,
      hourlyRateInr: 2500,
      verificationStatus: VerificationStatus.VERIFIED,
      avgRating: 4.8,
    },
  });

  // 7. Seed Clearly Labeled Demonstration Tenders (isDemo: true)
  const demoSource = await prisma.procurementSource.findUniqueOrThrow({ where: { code: 'DEMO_SEED' } });
  const itCat = await prisma.tenderCategory.findUnique({ where: { slug: 'information-technology' } });
  const solarCat = await prisma.tenderCategory.findUnique({ where: { slug: 'solar-energy' } });
  const roadsCat = await prisma.tenderCategory.findUnique({ where: { slug: 'roads-and-highways' } });
  const healthCat = await prisma.tenderCategory.findUnique({ where: { slug: 'medical-equipment' } });

  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400000);

  const demoTenders = [
    {
      externalTenderId: 'DEMO-NIT-2026-001',
      referenceNumber: 'DEMO/KA-IT/2026/001',
      slug: 'demo-municipal-cybersecurity-soc-implementation-karnataka',
      title: '[DEMO] Design & Implementation of Municipal Cybersecurity SOC & Cloud Governance',
      description: 'DEMONSTRATION RECORD: Sample tender illustrating IT & Cybersecurity procurement structure, eligibility clauses, and BOQ tracking.',
      scopeOfWork: 'Establish 24x7 Security Operations Center (SOC), SIEM deployment, VAPT of 18 citizen portals, and 3-year managed security services.',
      issuingAuthorityName: 'Sample State e-Governance Directorate (Demo Authority)',
      departmentName: 'Department of Electronics & IT (Demo)',
      tenderType: 'RFP',
      procurementMethod: 'QCBS',
      governmentLevel: 'STATE',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      workLocation: 'Bengaluru, Karnataka',
      estimatedValue: 45000000,
      emdAmount: 900000,
      tenderFee: 10000,
      performanceSecurityPct: 5,
      publicationDate: daysFromNow(-5),
      documentDownloadDeadline: daysFromNow(16),
      preBidMeetingDate: daysFromNow(4),
      closingDate: daysFromNow(18),
      openingDate: daysFromNow(20),
      contractDurationDays: 1095,
      categoryId: itCat?.id,
      officialSourceUrl: 'https://eprocure.gov.in/',
      keywords: ['SOC', 'SIEM', 'Cybersecurity', 'ISO 27001', 'Cloud', 'VAPT'],
      requirements: [
        {
          category: 'FINANCIAL',
          title: 'Minimum Average Annual Turnover',
          description: 'Minimum average annual turnover of INR 3.50 Crore over the last 3 audited financial years.',
          isMandatory: true,
          minTurnoverInr: 35000000,
          sourceDocument: 'Sample RFP Section 3.2',
          sourcePage: 12,
          sourceSection: 'Eligibility Criteria - Financial',
        },
        {
          category: 'CERTIFICATION',
          title: 'ISO/IEC 27001 Certification',
          description: 'Bidder must hold valid ISO/IEC 27001:2013 or 2022 certification on the date of bid submission.',
          isMandatory: true,
          sourceDocument: 'Sample RFP Section 3.4',
          sourcePage: 14,
          sourceSection: 'Quality & Security Standards',
        },
        {
          category: 'EXPERIENCE',
          title: 'Similar SOC / Managed Security Project',
          description: 'At least 1 completed government/PSU cybersecurity or managed IT project of value >= INR 2.00 Crore.',
          isMandatory: true,
          minExperience: 3,
          sourceDocument: 'Sample RFP Section 3.3',
          sourcePage: 13,
          sourceSection: 'Technical Experience',
        },
        {
          category: 'REGISTRATION',
          title: 'Valid GST & PAN Registration',
          description: 'Active Indian GSTIN and PAN certificate required.',
          isMandatory: true,
          sourceDocument: 'Sample RFP Section 2.1',
          sourcePage: 7,
          sourceSection: 'Mandatory Bid Documents',
        },
      ],
    },
    {
      externalTenderId: 'DEMO-NIT-2026-002',
      referenceNumber: 'DEMO/MH-SOLAR/2026/014',
      slug: 'demo-rooftop-solar-pv-grid-connected-hospitals-maharashtra',
      title: '[DEMO] EPC of 2.5 MW Grid-Connected Rooftop Solar PV Plants across District Hospitals',
      description: 'DEMONSTRATION RECORD: Sample renewable energy tender for testing BOQ estimation, EMD tracking, and compliance checklists.',
      scopeOfWork: 'Site survey, design, supply, installation, net-metering coordination, and 5-year CMC of solar PV arrays across 12 public hospitals.',
      issuingAuthorityName: 'Sample State Energy Development Agency (Demo)',
      departmentName: 'Department of New & Renewable Energy (Demo)',
      tenderType: 'OPEN',
      procurementMethod: 'TWO_STAGE',
      governmentLevel: 'STATE',
      state: 'Maharashtra',
      district: 'Pune',
      workLocation: 'Pune & Nashik Divisions, Maharashtra',
      estimatedValue: 112500000,
      emdAmount: 2250000,
      tenderFee: 15000,
      performanceSecurityPct: 3,
      publicationDate: daysFromNow(-8),
      documentDownloadDeadline: daysFromNow(12),
      preBidMeetingDate: daysFromNow(2),
      closingDate: daysFromNow(14),
      openingDate: daysFromNow(15),
      contractDurationDays: 240,
      categoryId: solarCat?.id,
      officialSourceUrl: 'https://gem.gov.in/',
      keywords: ['Solar PV', 'EPC', 'Renewable Energy', 'Net Metering', 'MNRE'],
      requirements: [
        {
          category: 'FINANCIAL',
          title: 'Minimum Annual Turnover INR 8 Crore',
          description: 'Average annual turnover of at least INR 8.00 Crore in solar/electrical EPC during last 3 FYs.',
          isMandatory: true,
          minTurnoverInr: 80000000,
          sourceDocument: 'Sample NIT Clause 4.1',
          sourcePage: 9,
          sourceSection: 'Financial Qualification',
        },
        {
          category: 'REGISTRATION',
          title: 'Class-A Electrical Contractor License',
          description: 'Valid Class-A Electrical Contractor License issued by Chief Electrical Inspector.',
          isMandatory: true,
          sourceDocument: 'Sample NIT Clause 4.5',
          sourcePage: 10,
          sourceSection: 'Statutory Licenses',
        },
      ],
    },
    {
      externalTenderId: 'DEMO-NIT-2026-003',
      referenceNumber: 'DEMO/UP-PWD/2026/089',
      slug: 'demo-strengthening-widening-state-highway-corridor',
      title: '[DEMO] Strengthening and Widening of 28 km Two-Lane State Highway Corridor',
      description: 'DEMONSTRATION RECORD: Civil & Highway infrastructure tender example.',
      scopeOfWork: 'Bituminous pavement strengthening, shoulder widening, box culverts, crash barriers, and road signage.',
      issuingAuthorityName: 'Sample Public Works Department (Demo)',
      departmentName: 'Roads & Buildings Wing (Demo)',
      tenderType: 'OPEN',
      procurementMethod: 'L1',
      governmentLevel: 'STATE',
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      workLocation: 'Lucknow Division, Uttar Pradesh',
      estimatedValue: 284000000,
      emdAmount: 5000000,
      tenderFee: 25000,
      performanceSecurityPct: 5,
      publicationDate: daysFromNow(-3),
      closingDate: daysFromNow(24),
      openingDate: daysFromNow(25),
      contractDurationDays: 540,
      categoryId: roadsCat?.id,
      officialSourceUrl: 'https://eprocure.gov.in/',
      keywords: ['Highway', 'Civil Engineering', 'Bituminous', 'Culverts', 'PWD'],
      requirements: [
        {
          category: 'FINANCIAL',
          title: 'Minimum Annual Turnover INR 20 Crore',
          description: 'Minimum average annual civil construction turnover of INR 20.00 Crore.',
          isMandatory: true,
          minTurnoverInr: 200000000,
          sourceDocument: 'Sample SBD Clause 4.4',
          sourcePage: 18,
          sourceSection: 'Qualification Information',
        },
      ],
    },
    {
      externalTenderId: 'DEMO-NIT-2026-004',
      referenceNumber: 'DEMO/DL-HLTH/2026/032',
      slug: 'demo-procurement-automated-hematology-analyzers-delhi',
      title: '[DEMO] Supply, Installation & Calibration of 15 Automated 5-Part Hematology Analyzers',
      description: 'DEMONSTRATION RECORD: Medical equipment supply tender example.',
      scopeOfWork: 'Supply of CDSCO-approved 5-part hematology analyzers with reagents rate contract and 5-year warranty.',
      issuingAuthorityName: 'Sample Central Medical Procurement Agency (Demo)',
      departmentName: 'Ministry / Directorate of Health (Demo)',
      tenderType: 'OPEN',
      procurementMethod: 'TWO_STAGE',
      governmentLevel: 'CENTRAL',
      state: 'Delhi',
      district: 'New Delhi',
      workLocation: 'New Delhi',
      estimatedValue: 18500000,
      emdAmount: 370000,
      tenderFee: 5000,
      performanceSecurityPct: 3,
      publicationDate: daysFromNow(-2),
      closingDate: daysFromNow(11),
      openingDate: daysFromNow(12),
      contractDurationDays: 1825,
      categoryId: healthCat?.id,
      officialSourceUrl: 'https://gem.gov.in/',
      keywords: ['Medical Equipment', 'CDSCO', 'ISO 13485', 'Hematology', 'Healthcare'],
      requirements: [
        {
          category: 'CERTIFICATION',
          title: 'ISO 13485 & CDSCO Import/Mfg License',
          description: 'Valid ISO 13485 quality certification and CDSCO medical device registration.',
          isMandatory: true,
          sourceDocument: 'Sample Bid Document Sec 5',
          sourcePage: 8,
          sourceSection: 'Regulatory Compliance',
        },
      ],
    },
  ];

  for (const t of demoTenders) {
    const { requirements, ...tenderFields } = t;
    const existing = await prisma.tender.findUnique({ where: { slug: tenderFields.slug } });
    if (!existing) {
      await prisma.tender.create({
        data: {
          ...tenderFields,
          sourceId: demoSource.id,
          ingestionMethod: IngestionMethod.DEMO_SEED,
          status: TenderStatus.ACTIVE,
          isDemo: true,
          requirements: {
            create: requirements,
          },
        },
      });
    }
  }

  // 8. Seed Demo Historical Awards (isDemo: true)
  const existingAwardCount = await prisma.tenderAward.count();
  if (existingAwardCount === 0) {
    await prisma.tenderAward.createMany({
      data: [
        {
          tenderTitle: '[DEMO] District Cloud Disaster Recovery Setup',
          awardingAuthority: 'Sample State IT Mission (Demo)',
          departmentName: 'Information Technology',
          categoryName: 'Information Technology',
          workLocation: 'Karnataka',
          procurementMethod: 'QCBS',
          publishedValueInr: 38400000,
          awardDate: daysFromNow(-45),
          awardedOrganization: 'Sample Systems Integrator Pvt Ltd',
          officialSourceUrl: 'https://eprocure.gov.in/',
          isDemo: true,
        },
        {
          tenderTitle: '[DEMO] 1.5 MW Solar Microgrid for Rural Polytechnic',
          awardingAuthority: 'Sample Technical Education Board (Demo)',
          departmentName: 'Renewable Energy',
          categoryName: 'Solar Energy',
          workLocation: 'Maharashtra',
          procurementMethod: 'L1',
          publishedValueInr: 69500000,
          awardDate: daysFromNow(-90),
          awardedOrganization: 'Sample CleanTech EPC Ltd',
          officialSourceUrl: 'https://gem.gov.in/',
          isDemo: true,
        },
      ],
    });
  }

  // 9. Seed Learning Academy Courses
  const course = await prisma.learningCourse.upsert({
    where: { slug: 'indian-public-procurement-fundamentals' },
    update: {},
    create: {
      slug: 'indian-public-procurement-fundamentals',
      title: 'Indian Government Procurement & Tender Fundamentals',
      summary: 'Learn how NITs, GeM bids, EMD exemptions, technical/financial envelopes, and GFR rules work across Indian authorities.',
      level: 'BEGINNER',
      sortOrder: 1,
      lessons: {
        create: [
          {
            slug: 'understanding-nit-and-rfp',
            title: 'Understanding NIT, RFP, EMD & Performance Security',
            sortOrder: 1,
            contentMd:
              '### Key Components of an Indian Tender\n\n- **Notice Inviting Tender (NIT):** Official summary of scope, dates, EMD, and eligibility.\n- **Earnest Money Deposit (EMD):** Bid security (typically 2%–5% unless MSE/Startup exemption applies under specific authority terms).\n- **Performance Security:** Post-award guarantee (commonly 3%–5% of contract value).\n\n> **Note:** Procurement rules and exemptions vary significantly by issuing authority and specific tender document. Always verify clauses in the official NIT.',
            quizData: {
              questions: [
                {
                  id: 'q1',
                  question: 'Which document is the official primary source for tender terms and deadlines?',
                  options: [
                    'Third-party summary emails',
                    'The official NIT and issued corrigenda on the authority portal',
                    'Verbal estimates from subcontractors',
                  ],
                  correctIndex: 1,
                },
                {
                  id: 'q2',
                  question: 'Are MSE EMD exemptions automatically guaranteed on every tender without checking the NIT?',
                  options: [
                    'Yes, always automatic',
                    'No, exemptions depend on specific authority rules and tender clauses',
                  ],
                  correctIndex: 1,
                },
              ],
            },
          },
        ],
      },
    },
  });

  console.log('Seed completed:', {
    adminEmail: adminUser.email,
    bidderEmail: bizUser.email,
    demoOrg: demoOrg.slug,
    course: course.slug,
  });
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
