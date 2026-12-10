#!/usr/bin/env node
/**
 * Set a member's login PIN directly in the database.
 *
 * Usage:
 *   node scripts/set-pin.js --contact=0978787960 --pin=0000
 *   node scripts/set-pin.js --contact=0978787960 --contact=+251911715827 --pin=0000
 *   node scripts/set-pin.js --all-members --pin=0000
 *
 * Contacts may be phone numbers (local or +251 form) or email addresses.
 * The PIN is bcrypt-hashed; the plain value is never stored.
 */
require('dotenv').config();
const { Client } = require('pg');
const bcrypt = require('bcryptjs');

const argv = process.argv.slice(2);
const argValue = (name) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};
const contacts = argv
  .filter((a) => a.startsWith('--contact='))
  .map((a) => a.slice('--contact='.length).trim())
  .filter(Boolean);
const setAllMembers = argv.includes('--all-members');
const pin = argValue('pin') || '0000';

if (!/^\d{4}$/.test(pin)) {
  console.error('PIN must be exactly 4 digits.');
  process.exit(1);
}

const canonical = (raw) => {
  const clean = String(raw || '').trim();
  if (!clean || clean.includes('@')) return clean.toLowerCase();
  const compact = clean.replace(/[\s\-()]/g, '');
  if (/^0[79]\d{8}$/.test(compact)) return `+251${compact.slice(1)}`;
  if (/^251[79]\d{8}$/.test(compact)) return `+${compact}`;
  if (/^\+251[79]\d{8}$/.test(compact)) return compact;
  return compact;
};
const variants = (raw) => {
  const clean = String(raw || '').trim();
  const canon = canonical(clean);
  const values = new Set([clean, canon]);
  if (canon.startsWith('+251')) {
    values.add(`0${canon.slice(4)}`);
    values.add(canon.slice(1));
  }
  return [...values].filter(Boolean);
};

(async () => {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  const params = [];
  let targetSql = '';
  if (setAllMembers) {
    targetSql = `
      SELECT DISTINCT u.user_id, u.name, u.phone, u.email
      FROM app_users u
      LEFT JOIN "GymMember" m ON m."appUserId" = u.user_id
      WHERE u.user_id IS NOT NULL
    `;
  } else {
    if (contacts.length === 0) {
      console.error('Pass at least one --contact=... or use --all-members.');
      process.exit(1);
    }
    const wanted = [...new Set(contacts.flatMap(variants))];
    const phones = wanted.filter((v) => !v.includes('@'));
    const emails = wanted.filter((v) => v.includes('@'));
    const clauses = [];
    if (phones.length) {
      params.push(phones);
      clauses.push(`u.phone = ANY($${params.length}::text[])`);
    }
    if (emails.length) {
      params.push(emails);
      clauses.push(`lower(u.email) = ANY($${params.length}::text[])`);
    }
    // Also include the app user explicitly linked to a GymMember whose phone or
    // email matches, so a member with a duplicate app_user row still works.
    params.push(phones.length ? phones : ['__none__']);
    const phoneIdx = params.length;
    params.push(emails.length ? emails : ['__none__']);
    const emailIdx = params.length;
    targetSql = `
      SELECT DISTINCT u.user_id, u.name, u.phone, u.email
      FROM app_users u
      WHERE ${clauses.join(' OR ')}
         OR u.user_id IN (
           SELECT m."appUserId" FROM "GymMember" m
           WHERE m.phone = ANY($${phoneIdx}::text[])
              OR lower(m.email) = ANY($${emailIdx}::text[])
         )
    `;
  }

  const { rows: targets } = await client.query(targetSql, params);
  if (targets.length === 0) {
    console.error('No matching app user found. Check the contact and try again.');
    await client.end();
    process.exit(2);
  }

  const hash = await bcrypt.hash(pin, 10);
  const ids = targets.map((t) => t.user_id);
  await client.query(
    'UPDATE app_users SET password_hash = $1 WHERE user_id = ANY($2::uuid[])',
    [hash, ids],
  );

  for (const t of targets) {
    console.log(`PIN ${pin} set for ${t.name} | phone=${t.phone || '-'} | email=${t.email}`);
  }
  console.log(`\nUpdated ${targets.length} app user(s).`);
  await client.end();
})().catch(async (err) => {
  console.error('ERR', err.message);
  process.exit(1);
});
