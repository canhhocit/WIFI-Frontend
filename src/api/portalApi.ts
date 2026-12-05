import { request } from './client';
import {
  EntityId,
  PortalInitResponse,
  PortalPreviewDataResponse,
  GuestLoginRequest,
  GuestLoginResponse,
  GuestSessionStatusResponse,
  OtpRequestDto,
  OtpVerifyRequestDto,
  OtpResultDto,
  SurveyDto,
  SurveyResponseSubmitRequest,
  SurveyResponseDto,
  CreateCitizenReportRequest,
  CitizenReportResponse
} from '../types/models';

export const portalApi = {
  getPreview: (token: string) => {
    return request<PortalPreviewDataResponse>(`/v1/portal/preview/${encodeURIComponent(token)}`);
  },

  init: (locationSlug?: string, apMac?: string, clientMac?: string) => {
    const params = new URLSearchParams();
    if (locationSlug) params.append('location', locationSlug);
    if (apMac) params.append('ap_mac', apMac);
    if (clientMac) params.append('client_mac', clientMac);
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<PortalInitResponse>(`/portal/init${query}`);
  },

  login: (data: GuestLoginRequest) => {
    return request<GuestLoginResponse>('/portal/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getSessionStatus: (sessionToken: string) => {
    return request<GuestSessionStatusResponse>(`/portal/session/${encodeURIComponent(sessionToken)}`);
  },

  disconnectSession: (sessionToken: string) => {
    return request<GuestSessionStatusResponse>(`/portal/session/${encodeURIComponent(sessionToken)}/disconnect`, {
      method: 'POST',
    });
  },

  // OTP Verification & Device Remember
  sendOtp: (data: OtpRequestDto) => {
    return request<OtpResultDto>('/v1/portal/verification/otp/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  verifyOtp: (data: OtpVerifyRequestDto) => {
    return request<OtpResultDto>('/v1/portal/verification/otp/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  checkMac: (mac: string) => {
    return request<boolean>(`/v1/portal/verification/check-mac?mac=${encodeURIComponent(mac)}`);
  },

  // Surveys on Portal
  getSurvey: (surveyId: EntityId) => {
    return request<SurveyDto>(`/v1/portal/surveys/${surveyId}`);
  },

  submitSurvey: (surveyId: EntityId, data: SurveyResponseSubmitRequest) => {
    return request<SurveyResponseDto>(`/v1/portal/surveys/${surveyId}/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Báo lỗi Wi-Fi trực tiếp từ Portal
  reportIssue: (data: CreateCitizenReportRequest) => {
    return request<CitizenReportResponse>('/portal/report-issue', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
