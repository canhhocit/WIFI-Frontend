import React, { useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  AlertTriangle,
  Loader2,
  QrCode,
  Search,
  CheckCircle2,
  Router,
  MapPin,
  Unlink,
  PlusCircle,
  ListChecks,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { EntityId, NetworkDeviceDto } from '../types/models';
import { QrCodeScannerModal } from './QrCodeScannerModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  device?: NetworkDeviceDto | null;
}

type SelectionMode = 'EXISTING' | 'NEW';
type AssignFilter = 'ALL' | 'UNASSIGNED' | 'ASSIGNED';

const REASON_PRESETS = [
  'Hỏng cổng WAN / nguồn do chập điện, sét đánh',
  'Thiết bị mất kết nối GWN Cloud kéo dài, cần thay thế',
  'Lỗi phần cứng / treo thiết bị định kỳ',
  'Điều chuyển / nâng cấp thiết bị tại điểm phát',
];

export const DeviceSwapModal: React.FC<Props> = ({ isOpen, onClose, onSuccess, device }) => {
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('EXISTING');
  const [gwnList, setGwnList] = useState<NetworkDeviceDto[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [assignFilter, setAssignFilter] = useState<AssignFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNewDeviceId, setSelectedNewDeviceId] = useState<EntityId | null>(null);

  const [oldDeviceAction, setOldDeviceAction] = useState<'DECOMMISSION' | 'UNASSIGN'>('DECOMMISSION');

  // Manual new GWN fields (when selectionMode === 'NEW')
  const [newSerialNumber, setNewSerialNumber] = useState('');
  const [newMacAddress, setNewMacAddress] = useState('');
  const [newModel, setNewModel] = useState('GWN7001');
  const [newVendor, setNewVendor] = useState('Grandstream');
  const [swapReason, setSwapReason] = useState(REASON_PRESETS[0]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannerTarget, setScannerTarget] = useState<'SN' | 'MAC' | null>(null);

  // Reset form & load all GWN routers whenever modal opens or target device changes
  useEffect(() => {
    if (!isOpen) return;
    setSelectionMode('EXISTING');
    setAssignFilter('ALL');
    setSearchTerm('');
    setSelectedNewDeviceId(null);
    setOldDeviceAction('DECOMMISSION');
    setNewSerialNumber('');
    setNewMacAddress('');
    setNewModel(device?.model || 'GWN7001');
    setNewVendor(device?.vendor || 'Grandstream');
    setSwapReason(REASON_PRESETS[0]);
    setError(null);

    let cancelled = false;
    setLoadingList(true);
    adminApi
      .getNetworkDevices({ type: 'ROUTER', page: 0, size: 1000 })
      .then((res) => {
        if (cancelled) return;
        const items = (res.content || []).filter(
          (d) => d.id !== device?.id && d.status?.toUpperCase() !== 'DECOMMISSIONED'
        );
        // Ưu tiên đưa thiết bị chưa gán lên đầu, sau đó tới ONLINE
        items.sort((a, b) => {
          const aUnassigned = a.locationId ? 1 : 0;
          const bUnassigned = b.locationId ? 1 : 0;
          if (aUnassigned !== bUnassigned) return aUnassigned - bUnassigned;
          const aOnline = a.status?.toUpperCase() === 'ONLINE' ? 0 : 1;
          const bOnline = b.status?.toUpperCase() === 'ONLINE' ? 0 : 1;
          if (aOnline !== bOnline) return aOnline - bOnline;
          return (a.macAddress || '').localeCompare(b.macAddress || '');
        });
        setGwnList(items);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || 'Không thể tải danh sách thiết bị GWN');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, device]);

  const counts = useMemo(() => {
    const unassigned = gwnList.filter((d) => !d.locationId).length;
    const assigned = gwnList.filter((d) => !!d.locationId).length;
    return { all: gwnList.length, unassigned, assigned };
  }, [gwnList]);

  const filteredGwnList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return gwnList.filter((d) => {
      if (assignFilter === 'UNASSIGNED' && d.locationId) return false;
      if (assignFilter === 'ASSIGNED' && !d.locationId) return false;
      if (!q) return true;
      return (
        (d.macAddress || '').toLowerCase().includes(q) ||
        (d.serialNumber || '').toLowerCase().includes(q) ||
        (d.model || '').toLowerCase().includes(q) ||
        (d.name || '').toLowerCase().includes(q) ||
        (d.locationName || '').toLowerCase().includes(q)
      );
    });
  }, [gwnList, assignFilter, searchTerm]);

  const selectedGwn = useMemo(
    () => gwnList.find((d) => d.id === selectedNewDeviceId) || null,
    [gwnList, selectedNewDeviceId]
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!device?.locationId) {
      setError('Router GWN cần được gắn với một điểm phát sóng cụ thể để thực hiện thay thế');
      return;
    }

    if (selectionMode === 'EXISTING' && !selectedNewDeviceId) {
      setError('Vui lòng chọn một Router GWN thay thế từ danh sách bên dưới');
      return;
    }

    if (selectionMode === 'NEW') {
      const normalizedMac = newMacAddress.trim().toUpperCase().replace(/-/g, ':');
      if (!newSerialNumber.trim()) {
        setError('Vui lòng nhập Số Serial của GWN mới');
        return;
      }
      if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(normalizedMac)) {
        setError('Địa chỉ MAC phải đúng chuẩn (ví dụ: EC:74:D7:98:B0:42)');
        return;
      }
    }

    setLoading(true);
    setError(null);
    try {
      await adminApi.swapNetworkDevice({
        locationId: device.locationId,
        oldDeviceId: device.id,
        oldDeviceAction,
        deviceType: 'ROUTER',
        ...(selectionMode === 'EXISTING'
          ? { newDeviceId: selectedNewDeviceId! }
          : {
              newSerialNumber: newSerialNumber.trim(),
              newMacAddress: newMacAddress.trim().toUpperCase().replace(/-/g, ':'),
              newModel: newModel.trim() || undefined,
              newVendor: newVendor.trim() || undefined,
            }),
        swapReason: swapReason.trim(),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Lỗi khi thay thế Router GWN');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-md border border-slate-300 shadow-xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex justify-between items-center bg-slate-50 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-amber-600" />
              Thay thế Router GWN tại điểm phát
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Các Mesh AP theo cổng LAN tại điểm sẽ tự động gắn theo GWN mới sau khi thay thế.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Old GWN Info + Old Device Action */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                GWN hiện tại cần thay thế
              </div>
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <Router className="w-3.5 h-3.5 text-sky-700" />
                {device?.name || device?.model || 'Router GWN'} ({device?.model || 'GWN'})
              </div>
              <div className="font-mono text-[11px] text-slate-600">
                MAC: {device?.macAddress} | SN: {device?.serialNumber || '—'}
              </div>
              <div className="text-slate-700 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Điểm: <strong>{device?.locationName}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-center">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Trạng thái GWN cũ sau khi tháo
              </label>
              <select
                value={oldDeviceAction}
                onChange={(e) => setOldDeviceAction(e.target.value as 'DECOMMISSION' | 'UNASSIGN')}
                className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs bg-white focus:ring-1 focus:ring-[#004b87]"
              >
                <option value="DECOMMISSION">Hỏng / Ngừng sử dụng (DECOMMISSIONED)</option>
                <option value="UNASSIGN">Thu hồi về kho (Chuyển thành Chưa gán điểm)</option>
              </select>
            </div>
          </div>

          {/* Selection Mode Tabs */}
          <div className="flex border-b border-slate-200 gap-2">
            <button
              type="button"
              onClick={() => setSelectionMode('EXISTING')}
              className={`px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition cursor-pointer ${
                selectionMode === 'EXISTING'
                  ? 'border-[#004b87] text-[#004b87]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              Chọn từ danh sách GWN ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelectionMode('NEW')}
              className={`px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition cursor-pointer ${
                selectionMode === 'NEW'
                  ? 'border-[#004b87] text-[#004b87]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Nhập GWN mới (chưa có trên hệ thống)
            </button>
          </div>

          {/* Mode 1: Visual GWN List */}
          {selectionMode === 'EXISTING' ? (
            <div className="space-y-3">
              {/* Filter bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setAssignFilter('ALL')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer transition ${
                      assignFilter === 'ALL'
                        ? 'bg-[#004b87] text-white border-[#004b87]'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Tất cả ({counts.all})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssignFilter('UNASSIGNED')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer transition ${
                      assignFilter === 'UNASSIGNED'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    }`}
                  >
                    Chưa gán điểm ({counts.unassigned})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssignFilter('ASSIGNED')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer transition ${
                      assignFilter === 'ASSIGNED'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                    }`}
                  >
                    Đã gán điểm ({counts.assigned})
                  </button>
                </div>

                <div className="relative sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm MAC, Serial, điểm đang gắn..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-[#004b87]"
                  />
                </div>
              </div>

              {/* Visual GWN Cards */}
              <div className="border border-slate-200 rounded-md max-h-60 overflow-y-auto divide-y divide-slate-100 bg-slate-50/40">
                {loadingList ? (
                  <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-[#004b87]" />
                    Đang tải danh sách Router GWN...
                  </div>
                ) : filteredGwnList.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Không tìm thấy Router GWN phù hợp với bộ lọc.
                  </div>
                ) : (
                  filteredGwnList.map((gwn) => {
                    const isSelected = gwn.id === selectedNewDeviceId;
                    const isOnline = gwn.status?.toUpperCase() === 'ONLINE';
                    const isAssigned = !!gwn.locationId;
                    return (
                      <button
                        key={gwn.id}
                        type="button"
                        onClick={() => setSelectedNewDeviceId(gwn.id)}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition cursor-pointer ${
                          isSelected
                            ? 'bg-sky-50 ring-1 ring-inset ring-[#004b87]'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                isOnline
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isOnline ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              />
                              {isOnline ? 'ONLINE' : gwn.status || 'OFFLINE'}
                            </span>
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {gwn.name || gwn.model || 'GWN Router'}
                            </span>
                            <span className="text-[11px] text-slate-500">({gwn.model || 'GWN'})</span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-600">
                            MAC: <strong className="text-slate-800">{gwn.macAddress}</strong> | SN:{' '}
                            {gwn.serialNumber || '—'}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isAssigned ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 max-w-[210px] truncate">
                              <MapPin className="w-3 h-3 shrink-0 text-amber-600" />
                              <span className="truncate">Đã gán: {gwn.locationName}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Unlink className="w-3 h-3 shrink-0 text-emerald-600" />
                              Chưa gán điểm
                            </span>
                          )}
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-[#004b87] shrink-0" />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Warning if selected GWN is already assigned to another location */}
              {selectedGwn?.locationId && (
                <div className="p-2.5 bg-amber-50 border border-amber-300 rounded text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>
                    GWN <strong>{selectedGwn.macAddress}</strong> hiện đang gắn tại{' '}
                    <strong>{selectedGwn.locationName}</strong>. Khi xác nhận, thiết bị sẽ được{' '}
                    <strong>điều chuyển sang {device?.locationName}</strong> và điểm cũ sẽ không còn GWN này.
                  </span>
                </div>
              )}
            </div>
          ) : (
            /* Mode 2: Manual New GWN Entry */
            <div className="space-y-3 p-3.5 border border-slate-200 rounded-md bg-slate-50/40">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-gray-700">Số Serial GWN mới *</label>
                    <button
                      type="button"
                      onClick={() => setScannerTarget('SN')}
                      className="text-[10px] text-sky-600 hover:text-sky-800 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3 h-3" /> Quét QR
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="SN-XXXX-XXXX"
                    value={newSerialNumber}
                    onChange={(e) => setNewSerialNumber(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono focus:ring-1 focus:ring-[#004b87]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">Địa chỉ MAC GWN mới *</label>
                    <button
                      type="button"
                      onClick={() => setScannerTarget('MAC')}
                      className="text-[10px] text-sky-600 hover:text-sky-800 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3 h-3" /> Quét QR
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="EC:74:D7:98:B0:42"
                    value={newMacAddress}
                    onChange={(e) => setNewMacAddress(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono uppercase focus:ring-1 focus:ring-[#004b87]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Model thiết bị mới</label>
                  <input
                    type="text"
                    placeholder="GWN7001 / GWN7002"
                    value={newModel}
                    onChange={(e) => setNewModel(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs bg-white focus:ring-1 focus:ring-[#004b87]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Hãng sản xuất</label>
                  <input
                    type="text"
                    placeholder="Grandstream"
                    value={newVendor}
                    onChange={(e) => setNewVendor(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs bg-white focus:ring-1 focus:ring-[#004b87]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Reason */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="block text-xs font-medium text-slate-700">Lý do thay thế *</label>
              <div className="flex flex-wrap gap-1">
                {REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSwapReason(preset)}
                    className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer transition ${
                      swapReason === preset
                        ? 'bg-sky-50 border-sky-400 text-sky-800 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              required
              rows={2}
              value={swapReason}
              onChange={(e) => setSwapReason(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-[#004b87]"
            />
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 border border-slate-300 rounded text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading || (selectionMode === 'EXISTING' && !selectedNewDeviceId)}
              className="px-4 py-1.5 bg-[#004b87] hover:bg-[#003865] disabled:opacity-50 text-white rounded text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Xác nhận thay GWN
            </button>
          </div>
        </form>
      </div>

      {/* QR Scanner Modal */}
      <QrCodeScannerModal
        isOpen={scannerTarget !== null}
        onClose={() => setScannerTarget(null)}
        title={scannerTarget === 'SN' ? 'Quét Mã Vạch / QR Số Serial' : 'Quét Mã Vạch Địa Chỉ MAC'}
        onScanSuccess={(val) => {
          if (scannerTarget === 'SN') {
            setNewSerialNumber(val);
          } else if (scannerTarget === 'MAC') {
            setNewMacAddress(val);
          }
          setScannerTarget(null);
        }}
      />
    </div>
  );
};
