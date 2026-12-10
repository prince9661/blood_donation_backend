import fs from 'node:fs';
import admin from 'firebase-admin';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let messagingInstance = null;
let initialized = false;

function initFirebase() {
  if (initialized) return;
  initialized = true;

  let serviceAccount = null;
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } catch (err) {
      logger.warn({ err }, 'Invalid FIREBASE_SERVICE_ACCOUNT_JSON; falling back to mock push provider');
    }
  } else if (env.FIREBASE_SERVICE_ACCOUNT_PATH && fs.existsSync(env.FIREBASE_SERVICE_ACCOUNT_PATH)) {
    try {
      const raw = fs.readFileSync(env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8');
      serviceAccount = JSON.parse(raw);
    } catch (err) {
      logger.warn({ err }, 'Failed to read FIREBASE_SERVICE_ACCOUNT_PATH; falling back to mock push provider');
    }
  }

  if (serviceAccount) {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    }
    messagingInstance = admin.messaging();
    logger.info('Firebase Cloud Messaging provider initialized');
  } else {
    logger.info('Firebase credentials not provided; using mock push provider');
  }
}

function maskToken(token) {
  if (!token || token.length < 8) return '***';
  return `${token.slice(0, 4)}...${token.slice(-4)}`;
}

export const pushProvider = {
  async sendToTokens(tokens, { title, body, data = {} }) {
    initFirebase();

    const cleanTokens = (tokens || []).filter(Boolean);
    if (cleanTokens.length === 0) {
      return { successCount: 0, failureCount: 0, mode: messagingInstance ? 'fcm' : 'mock' };
    }

    const stringData = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, String(v)])
    );

    if (!messagingInstance) {
      logger.info(
        {
          provider: 'mock-push',
          tokenCount: cleanTokens.length,
          maskedTokens: cleanTokens.map(maskToken),
          title,
          body,
          data: stringData,
        },
        'Mock push notification dispatched'
      );
      return { successCount: cleanTokens.length, failureCount: 0, mode: 'mock' };
    }

    const response = await messagingInstance.sendEachForMulticast({
      tokens: cleanTokens,
      notification: { title, body },
      data: stringData,
    });

    logger.info(
      {
        provider: 'fcm',
        successCount: response.successCount,
        failureCount: response.failureCount,
      },
      'FCM multicast push dispatched'
    );

    return {
      successCount: response.successCount,
      failureCount: response.failureCount,
      mode: 'fcm',
    };
  },
};

