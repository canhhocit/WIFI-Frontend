export type SessionStatus = 'PENDING' | 'AUTHORIZED' | 'REVOKED' | 'EXPIRED' | 'FAILED';

export interface AuthFunnelStep {
  step: number;
  stepName: string;
  count: number;
  retentionPct: number;
  dropPct: number;
}

export interface LocationDto {
  id: number;
  slug: string;
  name: string;
  address?: string;
  description?: string;
  sessionDurationMinutes: number;
  maxBandwidthMbps: number;
  maxConcurrentUsers?: number;
  activeSessionsCount?: number;
  capacityUsagePercent?: number;
  termsAndConditions: string;
  welcomeMessage?: string;
  promoTitle?: string;
  promoContent?: string;
  promoBannerUrl?: string;
  backgroundImageUrl?: string;
  promoActionUrl?: string;
  adminUnitId?: number;
  adminUnitName?: string;
  locationCode?: string;
  latitude?: number;
  longitude?: number;
  status?: string;
  statusReason?: string;
  ispName?: string;
  circuitCode?: string;
  contactName?: string;
  contactPhone?: string;
  active: boolean;
  hasGwnRouter?: boolean;
  gwnRouterOnline?: boolean;
  assignedDeviceCount?: number;
  /** GREEN (đủ AP) | ORANGE (thiếu AP) | RED (router offline/mất kết nối hoặc 0 AP) | GRAY (chưa có GWN) */
  healthStatus?: string;
  /** Số AP thực đang kết nối (= số cổng LAN ON của router GWN), cache nền. null = chưa có dữ liệu. */
  activeApCount?: number | null;
  /** Số AP kỳ vọng mỗi điểm (cố định 4). */
  expectedApCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUnitDto {
  id: number;
  parentId?: number;
  parentName?: string;
  code: string;
  name: string;
  level: number;
  path: string;
  status: string;
  notes?: string;
  children?: AdminUnitDto[];
  createdAt?: string;
}

export interface LocationGroupDto {
  id: number;
  name: string;
  code: string;
  description?: string;
  color: string;
  locationCount: number;
  locationIds?: number[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateLocationGroupRequest {
  name: string;
  code: string;
  description?: string;
  color?: string;
  locationIds?: number[];
}

export interface NetworkDeviceDto {
  id: number;
  locationId?: number;
  locationName?: string;
  locationCode?: string;
  adminUnitName?: string;
  name?: string;
  gwnNetworkId?: string;
  deviceType: string;
  serialNumber: string;
  macAddress: string;
  model?: string;
  vendor?: string;
  firmwareVersion?: string;
  ipAddress?: string;
  status: string;
  cpuUsagePercent?: number;
  memoryUsagePercent?: number;
  uptimeSeconds?: number;
  lastSeenAt?: string;
  installedAt?: string;
  /** MESH_LIVE | MESH_UNREACHABLE | MESH_AUTH_FAILED | MESH_PENDING | GWN_CLOUD | GWN_SIMULATED | NOT_MONITORED */
  monitoringSource?: string;
  /** FACTORY = mesh đang dùng S/N gốc, MANAGED = đã đổi sang mật khẩu quản lý chung */
  meshCredentialState?: string;
  meshPasswordRotatedAt?: string;
}

export interface GwnPort {
  port: string;
  label: string;
  status: string;
  meshName?: string | null;
  meshMac?: string | null;
  meshIp?: string | null;
}

export interface GwnPortStatus {
  apiReachable: boolean;
  gwnName?: string | null;
  siteName?: string | null;
  ports: GwnPort[];
}

export interface NetworkDeviceUpsertRequest {
  locationId?: number | null;
  name?: string;
  deviceType: string;
  macAddress: string;
  serialNumber: string;
  model?: string;
  vendor?: string;
  ipAddress?: string;
  gwnNetworkId?: string;
  status?: string;
}

export interface AssignDeviceLocationRequest {
  locationId?: number | null;
  name?: string;
  gwnNetworkId?: string;
}

export interface NetworkDeviceImportResultDto {
  dryRun: boolean;
  totalRows: number;
  created: number;
  updated: number;
  unchanged: number;
  errors: { row: number; mac?: string; message: string }[];
}

export interface MeshApSsid {
  ssid?: string;
  bssid?: string;
  security?: string;
  hidden: boolean;
}

export interface MeshApRadio {
  band?: string;
  channel?: number;
  ssids: MeshApSsid[];
}

export interface MeshApClient {
  mac: string;
  ip?: string;
  hostname?: string;
  band?: string;
  ssid?: string;
  bssid?: string;
  linkSpeedMbps?: number | null;
  rssi?: number | null;
  txKbps?: number | null;
  rxKbps?: number | null;
}

/** Trạng thái mesh AP đọc trực tiếp từ thiết bị (API ubus) */
export interface MeshApSnapshotDto {
  deviceId: number;
  host?: string;
  monitoringMode: 'LIVE' | 'UNREACHABLE' | 'AUTH_FAILED' | 'ERROR' | 'NOT_CONFIGURED' | 'DISABLED' | string;
  message?: string;
  fetchedAt?: string;
  lastSuccessAt?: string;
  serialNumber?: string;
  model?: string;
  firmwareVersion?: string;
  hostname?: string;
  osRelease?: string;
  uptimeSeconds?: number;
  memoryUsagePercent?: number;
  loadAverage1m?: number;
  radios: MeshApRadio[];
  clients: MeshApClient[];
  credentialState?: string;
}

export interface DeviceSyncSummaryDto {
  syncedCount: number;
  updatedCount: number;
  createdCount: number;
  devices: NetworkDeviceDto[];
  message: string;
  simulated: boolean;
}

export interface DeviceSwapRequest {
  locationId: number;
  oldDeviceId?: number;
  newDeviceId?: number;
  oldDeviceAction?: 'DECOMMISSION' | 'UNASSIGN';
  deviceType: string;
  newSerialNumber?: string;
  newMacAddress?: string;
  newModel?: string;
  newVendor?: string;
  swapReason: string;
}

export interface GwnClientDto {
  mac: string;
  ip: string;
  hostname: string;
  ssid: string;
  apMac: string;
  apName: string;
  radioBand: string;
  rssi: number | null;
  bytesRx: number;
  bytesTx: number;
  connectTimeSeconds: number;
  lanPort?: string | null;
  wired?: boolean;
}

export interface GwnUpgradeResult {
  success: boolean;
  message: string;
  upgradedMacs: string[];
  targetFirmware: string;
  elapsedMs: number;
}

export interface ExcelImportSummaryDto {
  importSessionId: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  rowResults: Array<{
    rowNumber: number;
    code: string;
    name: string;
    valid: boolean;
    errors: string[];
  }>;
}

export interface CreateLocationRequest {
  slug: string;
  name: string;
  address?: string;
  description?: string;
  adminUnitId?: number;
  locationCode?: string;
  latitude?: number;
  longitude?: number;
  ispName?: string;
  circuitCode?: string;
  contactName?: string;
  contactPhone?: string;
  sessionDurationMinutes: number;
  maxBandwidthMbps: number;
  maxConcurrentUsers?: number;
  activeSessionsCount?: number;
  capacityUsagePercent?: number;
  termsAndConditions: string;
  welcomeMessage?: string;
  promoTitle?: string;
  promoContent?: string;
  promoBannerUrl?: string;
  backgroundImageUrl?: string;
  promoActionUrl?: string;
  active: boolean;
}

export interface UpdateLocationRequest {
  name: string;
  address?: string;
  description?: string;
  adminUnitId?: number;
  locationCode?: string;
  latitude?: number;
  longitude?: number;
  ispName?: string;
  circuitCode?: string;
  contactName?: string;
  contactPhone?: string;
  sessionDurationMinutes?: number;
  maxBandwidthMbps?: number;
  maxConcurrentUsers?: number;
  termsAndConditions: string;
  welcomeMessage?: string;
  promoTitle?: string;
  promoContent?: string;
  promoBannerUrl?: string;
  backgroundImageUrl?: string;
  promoActionUrl?: string;
  active?: boolean;
}

export interface DeviceDto {
  id: number;
  macAddress: string;
  ipAddress?: string;
  hostname?: string;
  userAgent?: string;
  osType?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  blocked: boolean;
  // Thông tin khách lấy từ cổng chào (GuestSession mới nhất theo MAC)
  guestName?: string | null;
  guestContact?: string | null;
  lastLocationName?: string | null;
  hasActiveSession?: boolean;
}

export interface DeviceSessionHistory {
  locationName?: string | null;
  guestName?: string | null;
  guestContact?: string | null;
  status?: string | null;
  ipAddress?: string | null;
  authorizedAt?: string | null;
  expiresAt?: string | null;
  createdAt?: string | null;
  bytesDownloaded?: number | null;
  bytesUploaded?: number | null;
}

export interface DeviceSurveyAnswer {
  question: string;
  answer: string;
}

export interface DeviceSurveyResponse {
  surveyId?: number | null;
  surveyTitle?: string | null;
  submittedAt?: string | null;
  answers: DeviceSurveyAnswer[];
}

export interface DeviceDetail {
  device: DeviceDto;
  sessions: DeviceSessionHistory[];
  surveys: DeviceSurveyResponse[];
}

export interface SessionSyncSummaryDto {
  checkedCount: number;
  onlineCount: number;
  updatedTrafficCount: number;
  expiredCount: number;
  skippedCount: number;
  cloudConnected: boolean;
  syncedAt: string;
  message: string;
}

export interface GuestSessionDto {
  id: number;
  sessionToken: string;
  locationId: number;
  locationName: string;
  locationSlug: string;
  deviceId?: number;
  macAddress: string;
  ipAddress: string;
  guestName?: string;
  guestContact?: string;
  consentGiven: boolean;
  consentTimestamp: string;
  status: SessionStatus;
  authorizedAt?: string;
  expiresAt?: string;
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
  failureReason?: string;
  gatewayReference?: string;
  bytesDownloaded?: number;
  bytesUploaded?: number;
  remainingSeconds?: number;
  createdAt: string;
}

export interface PortalInitResponse {
  location: LocationDto;
  clientIp: string;
  clientMacHint: string;
  mockGateway: boolean;
  gatewayNotice: string;
  activeCampaign?: CampaignDto;
  activeSurvey?: SurveyDto;
  portalTemplate?: PortalTemplateDto;
  macRemembered?: boolean;
  otpRequired?: boolean;
  currentActiveUsers?: number;
  maxConcurrentUsers?: number;
  capacityReached?: boolean;
}

export interface PortalPreviewLinkResponse {
  token: string;
  expiresAt: string;
}

export interface PortalPreviewDataResponse {
  previewData: PortalInitResponse;
  expiresAt: string;
}

export interface GuestLoginRequest {
  locationSlug: string;
  macAddress?: string;
  guestName?: string;
  guestContact?: string;
  consentGiven: boolean;
}

export interface GuestLoginResponse {
  sessionId: number;
  sessionToken: string;
  status: SessionStatus;
  simulated: boolean;
  simulatedNotice: string;
  expiresAt: string;
  durationMinutes: number;
  locationName: string;
  message: string;
}

export interface GuestSessionStatusResponse {
  sessionToken: string;
  status: SessionStatus;
  simulated: boolean;
  simulatedNotice: string;
  remainingSeconds: number;
  expiresAt?: string;
  authorizedAt?: string;
  locationName: string;
  macAddress: string;
  ipAddress: string;
  maxBandwidthMbps: number;
  revokeReason?: string;
  activeCampaign?: CampaignDto;
}

export interface AdminUserDto {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: string;
  enabled: boolean;
  adminUnitId?: number;
  adminUnitName?: string;
  phoneNumber?: string;
  failedLoginAttempts?: number;
  lockedUntil?: string;
  locked?: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  tokenType: string;
  user: AdminUserDto;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface GatewayStatusDto {
  adapterType: string;
  healthy: boolean;
  simulated: boolean;
  version: string;
  statusMessage: string;
  totalAuthorizations: number;
  totalRevocations: number;
  failedOperations: number;
  simulateFailures: boolean;
  simulatedLatencyMs: number;
  lastCheckedAt: string;
}

export interface MockGatewayConfigDto {
  simulateFailures?: boolean;
  simulatedLatencyMs?: number;
}

export interface GatewayTransactionDto {
  id: number;
  sessionId?: number;
  operation: string;
  adapterType: string;
  simulated: boolean;
  success: boolean;
  statusCode?: number;
  errorMessage?: string;
  rawResponse?: string;
  executionTimeMs?: number;
  createdAt: string;
}

export interface AuditEventDto {
  id: number;
  action: string;
  actorUsername: string;
  clientIp?: string;
  targetType?: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export interface LocationAnalyticsDto {
  locationName: string;
  sessionCount: number;
  percentage: number;
}

export interface HourlyTrendDto {
  timeLabel: string;
  sessionCount: number;
  uniqueDevices: number;
}

export interface DeviceTopologySummaryDto {
  totalLocations: number;
  errorLocations: number;
  totalDevices: number;
  errorDevices: number;
  routerOnline: number;
  routerOffline: number;
  switchOnline: number;
  switchOffline: number;
  apOnline: number;
  apOffline: number;
  apUnmonitored?: number;
  clientWired: number;
  clientWireless: number;
}

export interface DashboardOverviewDto {
  totalSessions: number;
  activeSessions: number;
  totalLocations: number;
  activeLocations: number;
  unassignedLocations?: number;
  offlineLocations?: number;
  degradedLocations?: number;
  todaySessions: number;
  totalDevices: number;
  gatewayStatus: GatewayStatusDto;
  sessionsByStatus: Record<string, number>;
  locationDistribution: LocationAnalyticsDto[];
  topology?: DeviceTopologySummaryDto;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface CampaignDto {
  id: number;
  title: string;
  description?: string;
  bannerUrl?: string;
  galleryUrls?: string[];
  videoUrl?: string;
  actionUrl?: string;
  targetAdminUnitId?: number;
  targetLocationId?: number;
  priority: number;
  startTime: string;
  endTime: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  createdBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCampaignRequest {
  title: string;
  description?: string;
  bannerUrl?: string;
  galleryUrls?: string[];
  videoUrl?: string;
  actionUrl?: string;
  targetAdminUnitId?: number;
  targetLocationId?: number;
  priority?: number;
  startTime: string;
  endTime: string;
}

export interface ApproveCampaignRequest {
  comment?: string;
  rejectReason?: string;
}

export interface SurveyBranchingRuleDto {
  id?: number;
  questionId?: number;
  conditionValue: string;
  nextQuestionId?: number;
  terminateSurvey: boolean;
}

export interface SurveyQuestionDto {
  id?: number;
  surveyId?: number;
  questionText: string;
  questionType: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'TEXT' | 'RATING';
  optionsJson?: string;
  sortOrder: number;
  required: boolean;
  branchingRules?: SurveyBranchingRuleDto[];
}

export interface SurveyDto {
  id: number;
  campaignId?: number;
  title: string;
  description?: string;
  maxResponsesQuota?: number;
  currentResponsesCount: number;
  active: boolean;
  hasGwnRouter?: boolean;
  gwnRouterOnline?: boolean;
  assignedDeviceCount?: number;
  createdAt?: string;
  updatedAt?: string;
  questions?: SurveyQuestionDto[];
}

export interface SurveyResponseSubmitRequest {
  locationId?: number;
  clientMac: string;
  answers: Record<string, any>;
}

export interface SurveyResponseDto {
  id: number;
  surveyId: number;
  locationId?: number;
  locationName?: string;
  clientMac: string;
  answersJson: string;
  submittedAt: string;
}

export interface TextFeedbackItemDto {
  responseId: number;
  locationName: string;
  clientMac: string;
  submittedAt: string;
  answerText: string;
}

export interface QuestionAnalyticsDto {
  questionId: number;
  questionText: string;
  questionType: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'RATING' | 'TEXT';
  required: boolean;
  totalAnswersCount: number;
  optionCounts: Record<string, number>;
  optionPercentages: Record<string, number>;
  averageRating?: number;
  ratingCounts: Record<number, number>;
  textResponses: TextFeedbackItemDto[];
}

export interface SurveyAnalyticsDto {
  surveyId: number;
  surveyTitle: string;
  totalResponses: number;
  maxResponsesQuota: number;
  completionRatePercent: number;
  averageRating?: number;
  locationDistribution: Record<string, number>;
  questionAnalytics: QuestionAnalyticsDto[];
}

export interface PortalTemplateDto {
  id?: number;
  name: string;
  templateType: 'DEFAULT' | 'CULTURAL' | 'BANNER_SURVEY' | 'VIDEO_AD';
  themeColor: string;
  backgroundColor: string;
  backgroundImageUrl?: string;
  logoUrl?: string;
  bannerUrl?: string;
  title: string;
  welcomeText?: string;
  buttonText: string;
  termsText?: string;
  layoutConfig?: string;
  active: boolean;
}

export interface PortalTemplateVersionDto {
  id: number;
  templateId: number;
  versionNumber: number;
  versionName?: string;
  snapshotJson: string;
  createdBy: string;
  createdAt: string;
}

export interface OtpRequestDto {
  phoneNumber: string;
  clientMac: string;
}

export interface OtpVerifyRequestDto {
  phoneNumber: string;
  clientMac: string;
  otpCode: string;
}

export interface OtpResultDto {
  success: boolean;
  message: string;
  testCodeHint?: string;
  expiresInSeconds?: number;
  bypassOtpUntil?: string;
}

// ================= Phase 4: Telemetry, Alert Matrix, Incidents & GIS =================

export interface TelemetryMetricDto {
  id: number;
  deviceId: number;
  locationId: number;
  cpuUsagePercent: number;
  memoryUsagePercent: number;
  pingLatencyMs: number;
  packetLossPercent: number;
  connectedClients: number;
  rxBytesDelta: number;
  txBytesDelta: number;
  online: boolean;
  recordedAt: string;
}

export interface IngestTelemetryRequest {
  deviceId: number;
  locationId: number;
  cpuUsagePercent: number;
  memoryUsagePercent: number;
  pingLatencyMs: number;
  packetLossPercent: number;
  connectedClients: number;
  rxBytesDelta: number;
  txBytesDelta: number;
  online: boolean;
}

export interface AlertRuleDto {
  id: number;
  name: string;
  metricType: 'CPU' | 'MEMORY' | 'LATENCY' | 'PACKET_LOSS' | 'OFFLINE';
  thresholdValue: number;
  durationMinutes: number;
  severity: 'WARNING' | 'CRITICAL';
  notificationChannel: 'EMAIL' | 'SMS' | 'TELEGRAM' | 'WEBHOOK';
  recipientTarget?: string;
  enabled: boolean;
}

export type IncidentSeverity = 'CRITICAL' | 'MAJOR' | 'MINOR';
export type IncidentStatus = 'OPEN' | 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type RootCauseCategory = 'POWER_OUTAGE' | 'FIBER_CUT' | 'HARDWARE_FAILURE' | 'CONFIG_ERROR' | 'UNKNOWN' | string;

export interface IncidentTicketDto {
  id: number;
  ticketCode: string;
  locationId: number;
  locationName?: string;
  deviceId?: number;
  deviceMac?: string;
  title: string;
  description?: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  assignedTo?: string;
  assignedGroup?: string;
  reportedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  slaDeadline: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  resolutionSummary?: string;
  rootCauseCategory?: RootCauseCategory;
  slaBreached: boolean;
  updates?: IncidentUpdateDto[];
}

export interface IncidentUpdateDto {
  id: number;
  ticketId: number;
  updatedBy: string;
  previousStatus?: string;
  newStatus?: string;
  action?: string;
  note: string;
  attachmentUrl?: string;
  createdAt?: string;
}

export interface CreateIncidentRequest {
  locationId: number;
  deviceId?: number;
  title: string;
  description?: string;
  severity: IncidentSeverity;
  incidentType?: string;
  assignedTo?: string;
  assignedGroup?: string;
  citizenReportId?: number;
}

export interface AssignIncidentRequest {
  assignedTo: string;
  assignedGroup?: string;
  note?: string;
}

export interface IncidentAssigneeDto {
  id: number;
  username: string;
  fullName: string;
  role: string;
  roleLabel: string;
  unitGroup: string;
}

export interface ResolveIncidentRequest {
  resolutionSummary: string;
  rootCauseCategory: RootCauseCategory;
}

export type CitizenIssueType =
  | 'SLOW_CONNECTION'
  | 'CANNOT_CONNECT'
  | 'SIGNAL_WEAK'
  | 'PORTAL_ERROR'
  | 'POWER_OUTAGE'
  | 'OTHER';

export interface CreateCitizenReportRequest {
  locationId?: number;
  locationSlug?: string;
  issueType: CitizenIssueType;
  description?: string;
  reporterName?: string;
  phoneNumber?: string;
  clientMac?: string;
  clientIp?: string;
}

export interface CitizenReportResponse {
  reportId: number;
  incidentCreated: boolean;
  ticketCode?: string;
  locationName: string;
  message: string;
}

export interface CitizenReportDto {
  id: number;
  locationId?: number;
  locationName: string;
  clientMac?: string;
  clientIp?: string;
  phoneNumber?: string;
  reporterName?: string;
  issueType: CitizenIssueType;
  description?: string;
  status: 'PENDING' | 'AGGREGATED_TO_INCIDENT' | 'RESOLVED';
  incidentTicketId?: number;
  ticketCode?: string;
  createdAt: string;
}

export interface SlaMetricsDto {
  totalTickets: number;
  openTickets: number;
  resolvedTickets: number;
  slaBreachedCount: number;
  slaComplianceRatePercent: number;
  averageResolutionHours: number;
}

export interface GisLocationPinDto {
  id: number;
  slug: string;
  name: string;
  locationCode?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  adminUnitId?: number;
  adminUnitName?: string;
  districtName?: string;
  active: boolean;
  status: 'ONLINE' | 'OFFLINE' | 'DEGRADED';
  totalDevices: number;
  onlineDevices: number;
  hasGwnRouter?: boolean;
  activeSessionsCount: number;
  openIncidentsCount: number;
}

// ================= Phase 5: QoS Policies, Blacklist, 12-Month Access Logs & RADIUS =================

export interface NetworkBandwidthPolicyDto {
  id: number;
  name: string;
  description?: string;
  downloadSpeedKbps: number;
  uploadSpeedKbps: number;
  maxSessionSeconds: number;
  quotaMb?: number;
  priority: number;
  active: boolean;
}

export interface CreatePolicyRequest {
  name: string;
  description?: string;
  downloadSpeedKbps: number;
  uploadSpeedKbps: number;
  maxSessionSeconds: number;
  quotaMb?: number;
  priority?: number;
  active?: boolean;
}

export interface MacBlacklistDto {
  id: number;
  macAddress: string;
  reason: string;
  blockedBy: string;
  blockedAt: string;
  active: boolean;
}

export interface CreateBlacklistRequest {
  macAddress: string;
  reason: string;
}

export interface AccessLogRetentionDto {
  id: number;
  sessionId?: number;
  sessionToken?: string;
  clientMac: string;
  clientIp: string;
  locationId?: number;
  locationName?: string;
  phoneNumber?: string;
  authenticatedAt: string;
  disconnectedAt?: string;
  durationSeconds: number;
  bytesIn: number;
  bytesOut: number;
  terminationReason: string;
  retainedUntil: string;
  createdAt: string;
  dataSource?: 'DB' | 'MINIO' | 'OPENSEARCH' | string;
}

export interface OpenSearchStatusDto {
  enabled: boolean;
  reachable: boolean;
  endpoint: string;
  indexPrefix: string;
  clusterStatus: string;
  indexedDocumentCount: number;
  retentionDays: number;
  message: string;
}

export interface OpenSearchSyncResultDto {
  enabled: boolean;
  totalScanned: number;
  totalIndexed: number;
  message: string;
}

export interface LogArchiveBatchDto {
  id: number;
  archiveType: 'ACCESS_LOG' | 'GATEWAY_TX' | 'AUDIT_EVENT' | 'GUEST_SESSION' | string;
  archiveTypeLabel: string;
  periodKey: string;
  cutoffAt: string;
  windowStart?: string;
  windowEnd?: string;
  recordCount: number;
  zipSizeBytes: number;
  storageType: string;
  bucketName?: string;
  objectKey: string;
  checksumSha256?: string;
  retainedUntil: string;
  status: 'COMPLETED' | 'EXPIRED_PURGED' | string;
  triggeredBy: string;
  createdAt: string;
  purgedAt?: string;
}

export interface ArchiveConfigDto {
  enabled: boolean;
  cron: string;
  purgeExpiredCron: string;
  batchSize: number;
  minioActive: boolean;
  accessLogHotDays: number;
  accessLogMinioDays: number;
  gatewayTxHotDays: number;
  gatewayTxMinioDays: number;
  auditEventHotDays: number;
  auditEventMinioDays: number;
  guestSessionHotDays: number;
  guestSessionMinioDays: number;
  rememberedDeviceGraceDays: number;
  portalTemplateMaxVersions: number;
  sources: Record<string, string>;
  tableCounts: Record<string, number>;
}

export interface UpdateArchiveConfigRequest {
  enabled?: boolean;
  accessLogHotDays?: number;
  accessLogMinioDays?: number;
  gatewayTxHotDays?: number;
  gatewayTxMinioDays?: number;
  auditEventHotDays?: number;
  auditEventMinioDays?: number;
  guestSessionHotDays?: number;
  guestSessionMinioDays?: number;
  rememberedDeviceGraceDays?: number;
  portalTemplateMaxVersions?: number;
}

export interface ArchiveRunResultDto {
  executedAt: string;
  triggeredBy: string;
  createdBatches: LogArchiveBatchDto[];
  deletedRememberedDevices: number;
  deletedTemplateVersions: number;
  purgedExpiredMinioArchives: number;
  summaryMessage: string;
}

export interface RadiusClientDto {
  id: number;
  clientName: string;
  ipAddress: string;
  sharedSecret: string;
  nasIdentifier?: string;
  description?: string;
  enabled: boolean;
  createdAt: string;
}

export interface CreateRadiusClientRequest {
  clientName: string;
  ipAddress: string;
  sharedSecret: string;
  nasIdentifier?: string;
  description?: string;
  enabled?: boolean;
}

// ================= Phase 6: Government Reporting (Sở TT&TT / UBND TP Hải Phòng) =================

export interface DistrictStatDto {
  districtId: number;
  districtName: string;
  totalLocations: number;
  onlineLocations: number;
  availabilityPercent: number;
  totalSessions: number;
  totalDataGb: number;
  totalIncidents: number;
  slaCompliancePercent: number;
}

export interface GovernmentReportDto {
  reportPeriod: string;
  cityTitle: string;
  authorityName: string;
  generatedAt: string;
  totalTargetLocations: number;
  activeLocations: number;
  networkAvailabilityRate: number;
  totalCitizenSessions: number;
  totalDataServedTb: number;
  citizenSatisfactionRate: number;
  totalIncidentsReported: number;
  telecomSlaComplianceRate: number;
  averageResolutionHours: number;
  districtBreakdown: DistrictStatDto[];
}

export interface GovernmentReportHistoryDto {
  id: number;
  reportCode: string;
  title: string;
  period?: string;
  reportPeriod?: string;
  submittedBy: string;
  submittedByName?: string;
  status?: string;
  submissionStatus?: string;
  totalLocations: number;
  onlineLocations?: number;
  activeLocations?: number;
  slaPercentage?: number;
  availabilityRate?: number;
  totalSessions: number;
  totalDataGb?: number;
  citizenSatisfactionRate?: number;
  recipientAgency?: string;
  exportFormat?: string;
  fileUrl?: string;
  notes?: string;
  submittedAt?: string;
  createdAt: string;
}

export interface SubmitReportRequest {
  period: string;
  title?: string;
  recipientAgency?: string;
  exportFormat?: string;
  notes?: string;
}


// ================= Users, Roles, DNS & System Settings =================

export type AdminRoleType = 'ROLE_SUPER_ADMIN' | 'ROLE_ADMIN' | 'ROLE_SOTTTT_ADMIN' | 'ROLE_DISTRICT_OFFICER' | 'ROLE_COMMUNE_OFFICER' | 'ROLE_VIETTEL_ENGINEER';

export interface CreateAdminUserRequest {
  username: string;
  password: string;
  email: string;
  fullName: string;
  role: AdminRoleType;
  adminUnitId?: number;
  phoneNumber?: string;
}

export interface UpdateAdminUserRequest {
  fullName: string;
  email: string;
  role: AdminRoleType;
  adminUnitId?: number;
  phoneNumber?: string;
  newPassword?: string;
  enabled?: boolean;
}

export interface DnsDomainRuleDto {
  id: number;
  domainName: string;
  ruleType: 'BLOCKLIST' | 'WHITELIST';
  category?: string;
  description?: string;
  active: boolean;
  hasGwnRouter?: boolean;
  gwnRouterOnline?: boolean;
  assignedDeviceCount?: number;
  createdAt?: string;
}

export interface CreateDnsDomainRuleRequest {
  domainName: string;
  ruleType: 'BLOCKLIST' | 'WHITELIST';
  category?: string;
  description?: string;
  active?: boolean;
}

export interface SystemSettingDto {
  id: number;
  settingKey: string;
  settingValue: string;
  description?: string;
  category?: string;
  updatedAt?: string;
}

export interface UpdateSystemSettingRequest {
  settingValue: string;
  description?: string;
}

export interface RolePermissionDto {
  id: number;
  roleName: string;
  moduleName: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
}

export interface UpdateRolePermissionRequest {
  roleName: string;
  moduleName: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
}
