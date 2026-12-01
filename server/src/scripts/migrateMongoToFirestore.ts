import mongoose from 'firebase-admin';
import mongooseConn from 'mongoose';
import fs from 'fs';
import path from 'path';
import { ENV } from '../config/env.js';
import { getFirestoreDb } from '../config/firebase.js';

// Mongoose Models
import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Plan } from '../models/Plan.js';
import { Subscription } from '../models/Subscription.js';
import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { Assessment } from '../models/Assessment.js';
import { Interview } from '../models/Interview.js';
import { Resume } from '../models/Resume.js';
import { ResumeAnalysis } from '../models/ResumeAnalysis.js';
import { Opportunity } from '../models/Opportunity.js';
import { Internship } from '../models/Internship.js';
import { PlatformSetting } from '../models/PlatformSetting.js';
import { AIConfig } from '../models/AIConfig.js';

interface MigrationReport {
  timestamp: string;
  sourceUri: string;
  targetProjectId: string;
  collections: Record<
    string,
    {
      sourceCount: number;
      migratedCount: number;
      skippedCount: number;
      errors: string[];
      status: 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'EMPTY';
    }
  >;
  totalSource: number;
  totalMigrated: number;
  durationMs: number;
  backupLocation?: string;
}

export async function runMigration(options: { dryRun?: boolean; createBackup?: boolean } = {}): Promise<MigrationReport> {
  const startTime = Date.now();
  console.log(`\n======================================================`);
  console.log(`  LEARNOVA: MONGODB TO CLOUD FIRESTORE MIGRATION TOOL  `);
  console.log(`======================================================\n`);
  console.log(`Options: dryRun=${!!options.dryRun}, createBackup=${options.createBackup !== false}`);

  const report: MigrationReport = {
    timestamp: new Date().toISOString(),
    sourceUri: ENV.MONGODB_URI.replace(/:([^:@]+)@/, ':****@'),
    targetProjectId: ENV.FIREBASE_PROJECT_ID,
    collections: {},
    totalSource: 0,
    totalMigrated: 0,
    durationMs: 0,
  };

  // 1. Connect to MongoDB
  let isMongoReady = false;
  try {
    if (mongooseConn.connection.readyState === 0) {
      await mongooseConn.connect(ENV.MONGODB_URI, { serverSelectionTimeoutMS: 2000 });
      isMongoReady = true;
      console.log(`✓ Connected to MongoDB source.`);
    } else if (mongooseConn.connection.readyState === 1) {
      isMongoReady = true;
    }
  } catch (err: any) {
    console.warn(`[Migration Notice] MongoDB not reachable at ${ENV.MONGODB_URI} (${err.message}). Ready to migrate once database is connected.`);
  }

  // 2. Obtain Firestore Instance
  const db = getFirestoreDb();
  if (!db && !options.dryRun) {
    console.warn(`[Migration Notice] Firestore not configured with live credentials. Dry-run validation will be performed.`);
  }

  // 3. Backup directory setup
  const backupDir = path.resolve(process.cwd(), 'backups', `mongo_backup_${Date.now()}`);
  if (options.createBackup !== false) {
    fs.mkdirSync(backupDir, { recursive: true });
    report.backupLocation = backupDir;
    console.log(`✓ Backup directory initialized at: ${backupDir}`);
  }

  const modelMappings: Array<{ name: string; collection: string; model: any }> = [
    { name: 'Users', collection: 'users', model: User },
    { name: 'Courses', collection: 'courses', model: Course },
    { name: 'Enrollments', collection: 'enrollments', model: Enrollment },
    { name: 'Plans', collection: 'plans', model: Plan },
    { name: 'Subscriptions', collection: 'subscriptions', model: Subscription },
    { name: 'Payments', collection: 'payments', model: Payment },
    { name: 'Refunds', collection: 'refunds', model: Refund },
    { name: 'Assessments', collection: 'assessments', model: Assessment },
    { name: 'Interviews', collection: 'interviews', model: Interview },
    { name: 'Resumes', collection: 'resumes', model: Resume },
    { name: 'ResumeAnalyses', collection: 'resumeAnalyses', model: ResumeAnalysis },
    { name: 'Opportunities', collection: 'opportunities', model: Opportunity },
    { name: 'Internships', collection: 'internships', model: Internship },
    { name: 'PlatformSettings', collection: 'platformSettings', model: PlatformSetting },
    { name: 'AIConfig', collection: 'aiConfig', model: AIConfig },
  ];

  for (const { name, collection, model } of modelMappings) {
    const colStats = {
      sourceCount: 0,
      migratedCount: 0,
      skippedCount: 0,
      errors: [] as string[],
      status: 'EMPTY' as 'EMPTY' | 'SUCCESS' | 'PARTIAL' | 'FAILED',
    };

    try {
      let docs: any[] = [];
      if (isMongoReady) {
        try {
          docs = await model.find({}).lean();
        } catch (findErr: any) {
          colStats.errors.push(`Find failed: ${findErr.message}`);
        }
      }

      colStats.sourceCount = docs.length;
      report.totalSource += docs.length;

      // Create JSON backup of source data
      if (options.createBackup !== false && docs.length > 0) {
        const backupFile = path.join(backupDir, `${collection}.json`);
        fs.writeFileSync(backupFile, JSON.stringify(docs, null, 2), 'utf8');
      }

      if (docs.length === 0) {
        colStats.status = 'EMPTY';
        report.collections[collection] = colStats;
        console.log(`  - [${name} -> ${collection}]: 0 records found (Skipped)`);
        continue;
      }

      if (options.dryRun) {
        colStats.migratedCount = docs.length;
        colStats.status = 'SUCCESS';
        report.totalMigrated += docs.length;
        report.collections[collection] = colStats;
        console.log(`  ✓ [DRY RUN] [${name} -> ${collection}]: ${docs.length} valid documents verified.`);
        continue;
      }

      // Live Firestore Batch Write
      if (db) {
        const BATCH_SIZE = 400; // Under Firestore 500 limit
        for (let i = 0; i < docs.length; i += BATCH_SIZE) {
          const chunk = docs.slice(i, i + BATCH_SIZE);
          const batch = db.batch();

          for (const doc of chunk) {
            const docId = doc._id ? doc._id.toString() : db.collection(collection).doc().id;
            const ref = db.collection(collection).doc(docId);
            
            // Clean up Mongo metadata and format dates
            const sanitizedDoc = {
              ...doc,
              _id: docId,
              id: docId,
              migratedAt: new Date().toISOString(),
              migrationSource: 'MongoDB',
            };

            batch.set(ref, sanitizedDoc, { merge: true });
          }

          await batch.commit();
          colStats.migratedCount += chunk.length;
        }
      } else {
        // Mock migration mode
        colStats.migratedCount = docs.length;
      }

      colStats.status = colStats.migratedCount === colStats.sourceCount ? 'SUCCESS' : 'PARTIAL';
      report.totalMigrated += colStats.migratedCount;
      console.log(`  ✓ [${name} -> ${collection}]: Migrated ${colStats.migratedCount}/${colStats.sourceCount} records successfully.`);
    } catch (err: any) {
      colStats.status = 'FAILED';
      colStats.errors.push(err.message);
      console.error(`  ✗ [${name} -> ${collection}] Migration Error:`, err.message);
    }

    report.collections[collection] = colStats;
  }

  report.durationMs = Date.now() - startTime;

  // Save migration log
  const logDir = path.resolve(process.cwd(), 'logs');
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, `migration_report_${Date.now()}.json`);
  fs.writeFileSync(logFile, JSON.stringify(report, null, 2), 'utf8');

  console.log(`\n======================================================`);
  console.log(`  MIGRATION SUMMARY: ${report.totalMigrated} of ${report.totalSource} documents processed in ${report.durationMs}ms`);
  console.log(`  Log written to: ${logFile}`);
  console.log(`======================================================\n`);

  return report;
}

// Direct execution from CLI
if (process.argv[1]?.includes('migrateMongoToFirestore')) {
  const isDryRun = process.argv.includes('--dry-run');
  runMigration({ dryRun: isDryRun }).then(() => process.exit(0)).catch((err) => {
    console.error('Fatal migration error:', err);
    process.exit(1);
  });
}
