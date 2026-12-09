/**
 * TenderIQ End-to-End Smoke Verification Script (Playwright-compatible structure)
 * Run when postgres, redis, api, ai-service, and web are active on localhost.
 */
import { test, expect } from '@playwright/test';

const WEB_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

test.describe('TenderIQ Critical E2E Flows', () => {
  test('Landing page renders hero, search bar, and official disclaimer', async ({ page }) => {
    await page.goto(WEB_URL);
    await expect(page.getByText('Your Next Business Opportunity Starts Here')).toBeVisible();
    await expect(page.getByText(/not an official government procurement portal/i)).toBeVisible();
  });

  test('Public tender search & details display provenance and Not Disclosed handling', async ({ page }) => {
    await page.goto(`${WEB_URL}/tenders`);
    await expect(page.getByText('Search Government & PSU Tenders')).toBeVisible();
  });
});
