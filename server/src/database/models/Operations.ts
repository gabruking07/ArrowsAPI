import mongoose, { Schema } from 'mongoose';

const PurchaseSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true, index: true }, productId: { type: String, required: true }, tokenHash: { type: String, required: true, unique: true, select: false }, verifiedAt: Date, state: { type: String, enum: ['verified', 'consume_pending', 'refunded', 'revoked'], default: 'verified' }, coinsGranted: { type: Number, default: 0 }, entitlement: { type: String, default: '' }, orderId: { type: String, default: '' }, currency: { type: String, default: '' }, priceMicros: { type: Number, default: null } }, { timestamps: true, strict: 'throw', collection: 'purchases' });
PurchaseSchema.index({ playerId: 1, createdAt: -1 });
export const Purchase = mongoose.model('Purchase', PurchaseSchema);

const EntitlementSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true }, entitlement: { type: String, required: true }, purchaseId: { type: Schema.Types.ObjectId, required: true }, active: { type: Boolean, default: true }, grantedAt: { type: Date, default: Date.now }, revokedAt: Date }, { versionKey: false, collection: 'entitlements' });
EntitlementSchema.index({ playerId: 1, entitlement: 1 }, { unique: true });
export const Entitlement = mongoose.model('Entitlement', EntitlementSchema);

const AuditSchema = new Schema({ adminId: { type: String, required: true }, action: { type: String, required: true }, target: { type: String, required: true }, reason: { type: String, default: '' }, before: Schema.Types.Mixed, after: Schema.Types.Mixed, requestId: { type: String, default: '' }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, strict: 'throw', collection: 'audit_logs' });
AuditSchema.index({ createdAt: -1 });
AuditSchema.index({ target: 1, createdAt: -1 });
export const ArrowsAudit = mongoose.model('ArrowsAudit', AuditSchema);

const NonceSchema = new Schema({ nonce: { type: String, required: true, unique: true }, expiresAt: { type: Date, required: true } }, { versionKey: false, collection: 'service_nonces' });
NonceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const ServiceNonce = mongoose.model('ServiceNonce', NonceSchema);
