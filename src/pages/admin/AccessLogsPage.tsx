import React, { useEffect, useState } from 'react';
import { adminApi } from '../../api/adminApi';
import {
  AccessLogRetentionDto,
  ArchiveConfigDto,
  LocationDto,
  LogArchiveBatchDto,
  OpenSearchStatusDto,
  UpdateArchiveConfigRequest,
} from '../../types/models';
import { Pagination } from '../../components/Pagination';
import { useRbac } from '../../utils/rbac';
import {
  Search,
  Download,
  RefreshCw,
  Upload,
  Archive,
  Database,
  HardDrive,
  Play,
  Settings2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

const formatBytes = (bytes: number) => {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
};

export const AccessLogsPage: React.FC = () => {
  const { canEdit: canManageArchive } = useRbac('SETTINGS');
  const [activeTab, setActiveTab] = useState<'hot' | 'archives'>('hot');

  // Hot logs state
  const [logs, setLogs] = useState<AccessLogRetentionDto[]>([]);
  const [locations, setLocations] = useState<LocationDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [totalElements, setTotalElements] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(10);

  // Hot log filters
  const [clientMac, setClientMac] = useState<string>('');
  const [locationId, setLocationId] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [querySource, setQuerySource] = useState<'AUTO' | 'DB' | 'OPENSEARCH'>('AUTO');
  const [openSearchStatus, setOpenSearchStatus] = useState<OpenSearchStatusDto | null>(null);
  const [syncingOpenSearch, setSyncingOpenSearch] = useState<boolean>(false);

  // Archive batches state
  const [archives, setArchives] = useState<LogArchiveBatchDto[]>([]);
  const [archiveLoading, setArchiveLoading] = useState<boolean>(false);
  const [archivePage, setArchivePage] = useState<number>(0);
  const [archivePageSize, setArchivePageSize] = useState<number>(10);
  const [archiveTotalElements, setArchiveTotalElements] = useState<number>(0);
  const [archiveTotalPages, setArchiveTotalPages] = useState<number>(1);
  const [archiveTypeFilter, setArchiveTypeFilter] = useState<string>('ALL');
  const [archiveConfig, setArchiveConfig] = useState<ArchiveConfigDto | null>(null);

  // Manual run / test controls & Config modal
  const [runningArchive, setRunningArchive] = useState<boolean>(false);
  const [testRunType, setTestRunType] = useState<string>('ALL');
  const [testHotDaysOverride, setTestHotDaysOverride] = useState<string>('');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [cfgForm, setCfgForm] = useState<UpdateArchiveConfigRequest>({});

  const loadLogs = async (pageIndex = 0, size = pageSize, src = querySource) => {
    setLoading(true);
    try {
      const parsedLocId = locationId !== 'ALL' ? Number(locationId) : undefined;
      const parsedStart = startDate ? new Date(startDate).toISOString() : undefined;
      const parsedEnd = endDate ? new Date(endDate).toISOString() : undefined;

      const [logPage, locPage, osStatus] = await Promise.all([
        adminApi.searchAccessLogs({
          clientMac: clientMac || undefined,
          locationId: parsedLocId,
          startDate: parsedStart,
          endDate: parsedEnd,
          source: src,
          page: pageIndex,
          size: size,
        }),
        adminApi.getLocations({ page: 0, size: 100 }),
        adminApi.getOpenSearchStatus().catch(() => null),
      ]);

      setLogs(logPage.content);
      setTotalElements(logPage.totalElements);
      setTotalPages(logPage.totalPages);
      setPage(logPage.pageNumber);
      setLocations(locPage.content);
      if (osStatus) setOpenSearchStatus(osStatus);
    } catch (err) {
      console.error('Failed to load access logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSyncOpenSearch = async () => {
    setSyncingOpenSearch(true);
    setNotice(null);
    try {
      const res = await adminApi.syncAccessLogsToOpenSearch();
      setNotice({ type: 'ok', text: res.message });
      await loadLogs(0);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Lỗi đồng bộ dữ liệu lên OpenSearch' });
    } finally {
      setSyncingOpenSearch(false);
    }
  };

  const loadArchives = async (pageIndex = 0, size = archivePageSize, typeFilter = archiveTypeFilter) => {
    setArchiveLoading(true);
    try {
      const [batchPage, cfg] = await Promise.all([
        adminApi.listArchives({
          archiveType: typeFilter,
          page: pageIndex,
          size,
        }),
        adminApi.getArchiveConfig(),
      ]);
      setArchives(batchPage.content);
      setArchiveTotalElements(batchPage.totalElements);
      setArchiveTotalPages(batchPage.totalPages);
      setArchivePage(batchPage.pageNumber);
      setArchiveConfig(cfg);
      setCfgForm({
        enabled: cfg.enabled,
        accessLogHotDays: cfg.accessLogHotDays,
        accessLogMinioDays: cfg.accessLogMinioDays,
        gatewayTxHotDays: cfg.gatewayTxHotDays,
        gatewayTxMinioDays: cfg.gatewayTxMinioDays,
        auditEventHotDays: cfg.auditEventHotDays,
        auditEventMinioDays: cfg.auditEventMinioDays,
        guestSessionHotDays: cfg.guestSessionHotDays,
        guestSessionMinioDays: cfg.guestSessionMinioDays,
        rememberedDeviceGraceDays: cfg.rememberedDeviceGraceDays,
        portalTemplateMaxVersions: cfg.portalTemplateMaxVersions,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không thể tải danh sách gói nén MinIO' });
    } finally {
      setArchiveLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(0);
  }, []);

  useEffect(() => {
    if (activeTab === 'archives') {
      loadArchives(0);
    }
  }, [activeTab]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadLogs(0);
  };

  const handleRunArchiveNow = async () => {
    setRunningArchive(true);
    setNotice(null);
    try {
      const parsedOverride =
        testHotDaysOverride.trim() !== '' && !Number.isNaN(Number(testHotDaysOverride))
          ? Number(testHotDaysOverride)
          : undefined;
      const res = await adminApi.runArchiveNow({
        archiveType: testRunType,
        hotDaysOverride: parsedOverride,
      });
      setNotice({ type: 'ok', text: res.summaryMessage });
      await Promise.all([loadArchives(0), loadLogs(0)]);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Lỗi khi chạy nén dữ liệu lên MinIO' });
    } finally {
      setRunningArchive(false);
    }
  };

  const handleDownloadZip = async (batch: LogArchiveBatchDto) => {
    setDownloadingId(batch.id);
    setNotice(null);
    try {
      const fallbackName = batch.objectKey.split('/').pop() || `archive_${batch.id}.zip`;
      await adminApi.downloadArchiveZip(batch.id, fallbackName);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Tải xuống file ZIP thất bại' });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setNotice(null);
    try {
      const updated = await adminApi.updateArchiveConfig(cfgForm);
      setArchiveConfig(updated);
      setShowConfigModal(false);
      setNotice({ type: 'ok', text: 'Đã lưu cấu hình số ngày nén & bảo lưu MinIO.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Lỗi khi cập nhật cấu hình nén' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetToEnv = async () => {
    setSavingConfig(true);
    setNotice(null);
    try {
      const reset = await adminApi.resetArchiveConfigOverrides();
      setArchiveConfig(reset);
      setCfgForm({
        enabled: reset.enabled,
        accessLogHotDays: reset.accessLogHotDays,
        accessLogMinioDays: reset.accessLogMinioDays,
        gatewayTxHotDays: reset.gatewayTxHotDays,
        gatewayTxMinioDays: reset.gatewayTxMinioDays,
        auditEventHotDays: reset.auditEventHotDays,
        auditEventMinioDays: reset.auditEventMinioDays,
        guestSessionHotDays: reset.guestSessionHotDays,
        guestSessionMinioDays: reset.guestSessionMinioDays,
        rememberedDeviceGraceDays: reset.rememberedDeviceGraceDays,
        portalTemplateMaxVersions: reset.portalTemplateMaxVersions,
      });
      setShowConfigModal(false);
      setNotice({ type: 'ok', text: 'Đã khôi phục cấu hình nén về mặc định biến môi trường (ENV).' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không thể khôi phục cấu hình ENV' });
    } finally {
      setSavingConfig(false);
    }
  };

  const exportCsv = () => {
    if (logs.length === 0) return;

    const headers = [
      'ID',
      'Session Token',
      'Địa chỉ MAC',
      'Địa chỉ IP',
      'Điểm phát NVH',
      'Số điện thoại',
      'Thời điểm kết nối (UTC)',
      'Thời điểm ngắt kết nối (UTC)',
      'Thời lượng (giây)',
      'Bytes In',
      'Bytes Out',
      'Lý do kết thúc',
      'Hạn lưu trữ pháp lý 12 tháng',
    ];

    const rows = logs.map((log) => [
      log.id,
      log.sessionToken || 'N/A',
      log.clientMac,
      log.clientIp,
      `"${log.locationName || 'N/A'}"`,
      log.phoneNumber || 'N/A',
      log.authenticatedAt,
      log.disconnectedAt || '',
      log.durationSeconds,
      log.bytesIn,
      log.bytesOut,
      log.terminationReason,
      log.retainedUntil,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `nhat_ky_truy_cap_hai_phong_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            Nhật Ký Truy Cập Pháp Lý 12 Tháng
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'hot' ? (
            <>
              <button
                onClick={() => loadLogs(page)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-sm hover:bg-gray-50 shadow-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
              <button
                onClick={exportCsv}
                disabled={logs.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 rounded-sm shadow-sm"
              >
                <Upload className="w-4 h-4" />
                Xuất dữ liệu (CSV)
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => loadArchives(archivePage)}
                disabled={archiveLoading}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-sm hover:bg-gray-50 shadow-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${archiveLoading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
              {canManageArchive && (
                <button
                  onClick={() => setShowConfigModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-sm hover:bg-indigo-100 shadow-sm"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  Cấu hình số ngày nén
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="border-b border-gray-200 flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('hot')}
          className={`pb-2.5 inline-flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'hot'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Database className="w-4 h-4" />
          Dữ liệu nóng trên CSDL
        </button>
        <button
          onClick={() => setActiveTab('archives')}
          className={`pb-2.5 inline-flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'archives'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Archive className="w-4 h-4" />
          Kho Nén ZIP MinIO (Định kỳ cuối tháng)
        </button>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-sm border text-xs flex items-center justify-between ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {notice.text}
          </span>
          <button onClick={() => setNotice(null)} className="text-gray-500 hover:text-gray-800">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === 'hot' ? (
        <>
          {/* OpenSearch Status Banner */}
          {openSearchStatus && (
            <div className="bg-white px-4 py-2.5 rounded-sm border border-gray-200 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold border ${
                    openSearchStatus.reachable
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : openSearchStatus.enabled
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-gray-100 text-gray-600 border-gray-300'
                  }`}
                >
                  OpenSearch: {openSearchStatus.clusterStatus}
                </span>
                <span className="text-gray-600">
                  {openSearchStatus.enabled
                    ? `${openSearchStatus.indexedDocumentCount.toLocaleString('vi-VN')} bản ghi đã lập chỉ mục (${openSearchStatus.indexPrefix}-* · ${openSearchStatus.endpoint})`
                    : openSearchStatus.message}
                </span>
              </div>
              {canManageArchive && openSearchStatus.enabled && (
                <button
                  onClick={handleSyncOpenSearch}
                  disabled={syncingOpenSearch}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-800 text-white rounded-sm hover:bg-slate-900 disabled:bg-gray-300 font-medium"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingOpenSearch ? 'animate-spin' : ''}`} />
                  {syncingOpenSearch ? 'Đang đồng bộ OpenSearch...' : 'Đồng bộ DB -> OpenSearch'}
                </button>
              )}
            </div>
          )}

          {/* Filters Form */}
          <form
            onSubmit={handleSearch}
            className="bg-white p-4 rounded-sm border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-3 text-xs"
          >
            <div>
              <label className="block font-medium text-gray-700 mb-1">Địa chỉ MAC</label>
              <input
                type="text"
                placeholder="Tìm theo MAC..."
                value={clientMac}
                onChange={(e) => setClientMac(e.target.value)}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-sm font-mono"
              />
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">Điểm phát NVH</label>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-sm bg-white"
              >
                <option value="ALL">-- Tất cả điểm phát --</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">Từ ngày</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
              />
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">Đến ngày</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
              />
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">Nguồn tra cứu</label>
              <select
                value={querySource}
                onChange={(e) => {
                  const val = e.target.value as 'AUTO' | 'DB' | 'OPENSEARCH';
                  setQuerySource(val);
                  loadLogs(0, pageSize, val);
                }}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-sm bg-white"
              >
                <option value="AUTO">Tự động (OpenSearch / DB)</option>
                <option value="DB">PostgreSQL (Dữ liệu nóng)</option>
                <option value="OPENSEARCH">OpenSearch (Lịch sử 12 tháng)</option>
              </select>
            </div>

            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="w-full py-1.5 px-4 bg-indigo-600 text-white rounded-sm hover:bg-indigo-700 font-medium flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Search className="w-3.5 h-3.5" />
                Tra cứu
              </button>
            </div>
          </form>

          {/* Table */}
          <div className="bg-white rounded-sm border border-gray-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Phiên / MAC / IP</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Điểm phát NVH</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Thời điểm kết nối</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Thời lượng</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Lưu lượng dữ liệu</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Lý do kết thúc</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Bảo lưu đến ngày (365d)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto text-indigo-600 mb-1" />
                        Đang tra cứu nhật ký truy cập pháp lý...
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                        Không tìm thấy bản ghi nhật ký nào thỏa mãn điều kiện tìm kiếm
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-gray-900">{log.clientMac}</div>
                          <div className="font-mono text-[11px] text-gray-500">{log.clientIp}</div>
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-800">
                          {log.locationName || `NVH #${log.locationId}`}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          <div>{new Date(log.authenticatedAt).toLocaleDateString('vi-VN')}</div>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {new Date(log.authenticatedAt).toLocaleTimeString('vi-VN')}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-gray-700">
                          {Math.round(log.durationSeconds / 60)} phút
                        </td>
                        <td className="px-4 py-3 text-gray-700 font-mono text-[11px]">
                          <div>DL: {(log.bytesIn / (1024 * 1024)).toFixed(2)} MB</div>
                          <div className="text-gray-400">UL: {(log.bytesOut / (1024 * 1024)).toFixed(2)} MB</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border">
                            {log.terminationReason}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-indigo-700 font-semibold">
                            {new Date(log.retainedUntil).toLocaleDateString('vi-VN')}
                          </div>
                          <div className="text-[10px] text-emerald-600 font-medium">Hợp chuẩn 12 tháng</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalElements={totalElements}
              pageSize={pageSize}
              pageSizeOptions={[5, 10, 15, 20]}
              onPageChange={(newPage) => loadLogs(newPage, pageSize)}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                loadLogs(0, newSize);
              }}
              itemLabel="phiên lưu trữ"
            />
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* Summary Cards */}
          {archiveConfig && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
              <div className="bg-white p-3 rounded-sm border border-gray-200 shadow-sm">
                <div className="text-gray-500 mb-1 flex items-center gap-1">
                  <HardDrive className="w-3.5 h-3.5 text-indigo-600" />
                  Đích lưu trữ
                </div>
                <div className="font-bold text-gray-900">
                  {archiveConfig.minioActive ? 'MinIO S3' : 'Local Disk'}
                </div>
                <div className="text-[10px] text-gray-500 mt-0.5 font-mono">
                  Cron: {archiveConfig.cron}
                </div>
              </div>
              <div className="bg-white p-3 rounded-sm border border-gray-200 shadow-sm">
                <div className="text-gray-500 mb-1">Nhật ký 12 tháng (DB)</div>
                <div className="font-bold text-gray-900">{archiveConfig.tableCounts?.accessLogs ?? 0} dòng</div>
                <div className="text-[10px] text-indigo-600 mt-0.5">
                  Nóng {archiveConfig.accessLogHotDays}d · MinIO {archiveConfig.accessLogMinioDays}d
                </div>
              </div>
              <div className="bg-white p-3 rounded-sm border border-gray-200 shadow-sm">
                <div className="text-gray-500 mb-1">Phiên truy cập (DB)</div>
                <div className="font-bold text-gray-900">{archiveConfig.tableCounts?.guestSessions ?? 0} dòng</div>
                <div className="text-[10px] text-indigo-600 mt-0.5">
                  Nóng {archiveConfig.guestSessionHotDays}d · MinIO {archiveConfig.guestSessionMinioDays}d
                </div>
              </div>
              <div className="bg-white p-3 rounded-sm border border-gray-200 shadow-sm">
                <div className="text-gray-500 mb-1">Giao dịch Gateway (DB)</div>
                <div className="font-bold text-gray-900">{archiveConfig.tableCounts?.gatewayTransactions ?? 0} dòng</div>
                <div className="text-[10px] text-indigo-600 mt-0.5">
                  Nóng {archiveConfig.gatewayTxHotDays}d · MinIO {archiveConfig.gatewayTxMinioDays}d
                </div>
              </div>
              <div className="bg-white p-3 rounded-sm border border-gray-200 shadow-sm">
                <div className="text-gray-500 mb-1">Kiểm toán Admin (DB)</div>
                <div className="font-bold text-gray-900">{archiveConfig.tableCounts?.auditEvents ?? 0} dòng</div>
                <div className="text-[10px] text-indigo-600 mt-0.5">
                  Nóng {archiveConfig.auditEventHotDays}d · MinIO {archiveConfig.auditEventMinioDays}d
                </div>
              </div>
            </div>
          )}

          {/* Filter + Manual Run Bar */}
          <div className="bg-white p-3 rounded-sm border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-700">Loại dữ liệu:</span>
              <select
                value={archiveTypeFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setArchiveTypeFilter(val);
                  loadArchives(0, archivePageSize, val);
                }}
                className="px-3 py-1.5 border border-gray-300 rounded-sm bg-white"
              >
                <option value="ALL">-- Tất cả gói nén --</option>
                <option value="ACCESS_LOG">Nhật ký truy cập (ACCESS_LOG)</option>
                <option value="GUEST_SESSION">Phiên truy cập (GUEST_SESSION)</option>
                <option value="GATEWAY_TX">Giao dịch Gateway (GATEWAY_TX)</option>
                <option value="AUDIT_EVENT">Nhật ký kiểm toán (AUDIT_EVENT)</option>
              </select>
            </div>

            {canManageArchive && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={testRunType}
                  onChange={(e) => setTestRunType(e.target.value)}
                  className="px-2.5 py-1.5 border border-gray-300 rounded-sm bg-white"
                >
                  <option value="ALL">Chạy tất cả (ALL)</option>
                  <option value="ACCESS_LOG">Chỉ Nhật ký truy cập</option>
                  <option value="GUEST_SESSION">Chỉ Phiên truy cập</option>
                  <option value="GATEWAY_TX">Chỉ Giao dịch Gateway</option>
                  <option value="AUDIT_EVENT">Chỉ Nhật ký kiểm toán</option>
                </select>
                <input
                  type="number"
                  min={0}
                  placeholder="Số ngày giữ nóng test (để trống = cấu hình)"
                  value={testHotDaysOverride}
                  onChange={(e) => setTestHotDaysOverride(e.target.value)}
                  className="w-60 px-2.5 py-1.5 border border-gray-300 rounded-sm"
                />
                <button
                  onClick={handleRunArchiveNow}
                  disabled={runningArchive}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-sm hover:bg-indigo-700 disabled:bg-gray-300 font-medium shadow-sm"
                >
                  <Play className="w-3.5 h-3.5" />
                  {runningArchive ? 'Đang nén & đẩy MinIO...' : 'Chạy nén & dọn ngay'}
                </button>
              </div>
            )}
          </div>

          {/* Archive Batches Table */}
          <div className="bg-white rounded-sm border border-gray-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Loại dữ liệu / Kỳ</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Tệp lưu trữ (MinIO Object Key)</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-500 uppercase tracking-wider">Số dòng / Size ZIP</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Ngày nén / Tác nhân</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Bảo lưu đến</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-500 uppercase tracking-wider">Trạng thái</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-500 uppercase tracking-wider">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {archiveLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto text-indigo-600 mb-1" />
                        Đang tải danh sách gói nén trên MinIO...
                      </td>
                    </tr>
                  ) : archives.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                        Chưa có gói nén ZIP nào được tạo. Hệ thống tự động chạy cuối tháng hoặc bấm &ldquo;Chạy nén &amp; dọn ngay&rdquo; để kiểm thử.
                      </td>
                    </tr>
                  ) : (
                    archives.map((b) => (
                      <tr key={b.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-gray-900">{b.archiveTypeLabel}</div>
                          <div className="font-mono text-[11px] text-gray-500">
                            Kỳ: {b.periodKey} ({b.archiveType})
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-[11px] text-gray-800 break-all">{b.objectKey}</div>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {b.storageType} · {b.bucketName || 'N/A'}
                            {b.checksumSha256 ? ` · SHA256:${b.checksumSha256.slice(0, 12)}...` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          <div className="font-semibold text-gray-900">{b.recordCount.toLocaleString('vi-VN')} dòng</div>
                          <div className="text-[11px] text-indigo-600">{formatBytes(b.zipSizeBytes)}</div>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          <div>{new Date(b.createdAt).toLocaleString('vi-VN')}</div>
                          <div className="text-[10px] text-gray-400">Bởi: {b.triggeredBy}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-indigo-700">
                          {new Date(b.retainedUntil).toLocaleDateString('vi-VN')}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                              b.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-gray-100 text-gray-600 border-gray-300'
                            }`}
                          >
                            {b.status === 'COMPLETED' ? 'Đang lưu MinIO' : 'Đã hết hạn xóa'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {b.status === 'COMPLETED' && (
                            <button
                              onClick={() => handleDownloadZip(b)}
                              disabled={downloadingId === b.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-sm"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {downloadingId === b.id ? 'Đang tải...' : 'Tải ZIP'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={archivePage}
              totalPages={archiveTotalPages}
              totalElements={archiveTotalElements}
              pageSize={archivePageSize}
              pageSizeOptions={[10, 20, 50]}
              onPageChange={(newPage) => loadArchives(newPage, archivePageSize)}
              onPageSizeChange={(newSize) => {
                setArchivePageSize(newSize);
                loadArchives(0, newSize);
              }}
              itemLabel="gói nén ZIP"
            />
          </div>
        </div>
      )}

      {/* Modal Cấu hình số ngày nén */}
      {showConfigModal && archiveConfig && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-sm border border-gray-200 shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between bg-gray-50">
              <h3 className="text-sm font-bold text-gray-900">
                Cấu hình Số Ngày Giữ Nóng DB &amp; Bảo Lưu ZIP trên MinIO
              </h3>
              <button onClick={() => setShowConfigModal(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveConfig} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between p-3 bg-indigo-50/60 border border-indigo-100 rounded-sm">
                <div>
                  <div className="font-semibold text-gray-900">Bật tự động chạy cuối tháng ({archiveConfig.cron})</div>
                  <div className="text-[11px] text-gray-600">
                    Lưu tại bảng <span className="font-mono">system_settings</span> ghi đè lên biến môi trường <span className="font-mono">ENV</span> (không cần restart server).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={!!cfgForm.enabled}
                  onChange={(e) => setCfgForm((p) => ({ ...p, enabled: e.target.checked }))}
                  className="w-4 h-4 text-indigo-600"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Nhật ký 12 tháng — Giữ nóng DB (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.accessLogHotDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cfgForm.accessLogHotDays ?? 30}
                    onChange={(e) => setCfgForm((p) => ({ ...p, accessLogHotDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Nhật ký 12 tháng — Bảo lưu ZIP MinIO (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.accessLogMinioDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cfgForm.accessLogMinioDays ?? 365}
                    onChange={(e) => setCfgForm((p) => ({ ...p, accessLogMinioDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Phiên truy cập — Giữ nóng DB (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.guestSessionHotDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cfgForm.guestSessionHotDays ?? 30}
                    onChange={(e) => setCfgForm((p) => ({ ...p, guestSessionHotDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Phiên truy cập — Bảo lưu ZIP MinIO (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.guestSessionMinioDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cfgForm.guestSessionMinioDays ?? 365}
                    onChange={(e) => setCfgForm((p) => ({ ...p, guestSessionMinioDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Giao dịch Gateway — Giữ nóng DB (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.gatewayTxHotDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cfgForm.gatewayTxHotDays ?? 15}
                    onChange={(e) => setCfgForm((p) => ({ ...p, gatewayTxHotDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Giao dịch Gateway — Bảo lưu ZIP MinIO (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.gatewayTxMinioDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cfgForm.gatewayTxMinioDays ?? 180}
                    onChange={(e) => setCfgForm((p) => ({ ...p, gatewayTxMinioDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Nhật ký kiểm toán — Giữ nóng DB (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.auditEventHotDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cfgForm.auditEventHotDays ?? 30}
                    onChange={(e) => setCfgForm((p) => ({ ...p, auditEventHotDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Nhật ký kiểm toán — Bảo lưu ZIP MinIO (ngày)
                    <span className="ml-1 text-[10px] text-indigo-600">[{archiveConfig.sources?.auditEventMinioDays || 'ENV'}]</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cfgForm.auditEventMinioDays ?? 365}
                    onChange={(e) => setCfgForm((p) => ({ ...p, auditEventMinioDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Ân hạn xóa thiết bị nhớ OTP hết hạn (ngày)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cfgForm.rememberedDeviceGraceDays ?? 7}
                    onChange={(e) => setCfgForm((p) => ({ ...p, rememberedDeviceGraceDays: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Số phiên bản Cổng chào giữ tối đa / mẫu
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={cfgForm.portalTemplateMaxVersions ?? 20}
                    onChange={(e) => setCfgForm((p) => ({ ...p, portalTemplateMaxVersions: Number(e.target.value) }))}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-gray-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleResetToEnv}
                  disabled={savingConfig}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-sm font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Khôi phục mặc định ENV
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowConfigModal(false)}
                    className="px-3 py-1.5 text-gray-700 bg-white border border-gray-300 rounded-sm hover:bg-gray-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="px-4 py-1.5 bg-indigo-600 text-white rounded-sm hover:bg-indigo-700 font-medium"
                  >
                    {savingConfig ? 'Đang lưu...' : 'Lưu cấu hình'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
