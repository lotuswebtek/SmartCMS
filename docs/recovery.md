# SmartCMS recovery

SmartCMS aims to lose at most 24 hours of data and to restore service within 4 hours.

## Instant restore on Neon

Neon keeps a 6-hour instant restore window on the production branch. For a recent mistake, restore that branch from the Neon console before using a daily dump.

## Restore the database from a daily backup

1. Find the latest successful database object in the backup bucket, or locally in `.data/backups/backups/db/`.
2. Decrypt and decompress the file. Local development uses `BACKUP_ENCRYPTION_KEY` when it is set. Production must set that variable.
3. Create a fresh Neon branch, or an empty local database.
4. Restore with `psql`:

```bash
psql "$DIRECT_URL" < smartcms-restored.sql
```

5. Point `DATABASE_URL` and `DIRECT_URL` at the restored database and restart the app.

The daily GitHub Actions workflow runs at 02:00 UTC, dumps PostgreSQL, compresses and encrypts the dump, and uploads it to the R2 backup bucket. Retention keeps 7 daily, 4 weekly, and 3 monthly copies.

## Restore media

Weekly media copies are stored beside the database backups. Locally they live under `.data/backups/backups/media/`. Decrypt the archive and copy the files back into the media bucket, or into `.data/media` when R2 is not a real account.

## Check backup status

Platform administrators can open `/admin/backups` to see the last database and media backup time and status.
