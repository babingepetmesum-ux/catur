// =========================================================================
// MySatpam.com — IvanGuard Enterprise V7.0 · Owner Panel Module
// =========================================================================
// =========================================================================
// 11. PANEL OWNER V7.0 (PULL-PAYMENT, PROTOCOL MODE & 2-STEP OWNERSHIP)
// =========================================================================
const previewOwnerFee = v => { $('lblSliderFeeVal').innerText = `${v}% (${Math.round(parseFloat(v) * 100)} BPS)`; };

async function saveOwnerFee() {
  const val = parseFloat($('sliderPlatformFee').value);
  if (isNaN(val) || val < 0 || val > 10) return showToast(t('owner_fee_invalid_title'), t('owner_fee_invalid_msg'), "error");
  const newBps = Math.round(val * 100);
  if (newBps === Number(db.platformFeeBps)) {
    return showToast(t('common_no_changes'), t('owner_fee_same_msg', { pct: val }), "info");
  }
  const txHash = await trySendOnChainTx("setPlatformFeeBps", [newBps], "0", t('owner_fee_tx', { pct: val, bps: newBps }));
  if (txHash) { db.platformFeeBps = newBps; scheduleSaveState(); renderOwnerPanel(); showToast(t('owner_fee_saved_title'), t('owner_fee_saved_msg', { pct: val }), "success", txHash); }
}

async function ownerWithdrawPlatformFees() {
  if (Number(db.platformFeeBalance || 0) <= 0) return showToast(t('owner_withdraw_empty_title'), t('owner_withdraw_empty_msg'), "warning");
  const balStr = Number(db.platformFeeBalance || 0).toFixed(4);
  const txHash = await trySendOnChainTx("withdrawPlatformFees", [0], "0", t('owner_withdraw_tx', { bal: balStr }));
  if (txHash) { db.platformFeeBalance = 0; scheduleSaveState(); renderOwnerPanel(); showToast(t('owner_withdraw_ok_title'), t('owner_withdraw_ok_msg', { bal: balStr }), "success", txHash); }
}

async function ownerTransferPlatformOwnership() {
  const newOwner = $('inputNewPlatformOwner').value.trim();
  if (!ethers.isAddress(newOwner)) return showToast(t('owner_addr_bad_title'), t('owner_addr_bad_msg'), "warning");
  if (db.ownerWallet && newOwner.toLowerCase() === db.ownerWallet.toLowerCase()) {
    return showToast(t('owner_already_owner_title'), t('owner_already_owner_msg'), "info");
  }
  if (db.pendingOwnerWallet && newOwner.toLowerCase() === db.pendingOwnerWallet.toLowerCase()) {
    return showToast(t('owner_already_pending_title'), t('owner_already_pending_msg'), "info");
  }
  const txHash = await trySendOnChainTx("transferPlatformOwnership", [newOwner], "0", t('owner_transfer_tx', { addr: newOwner }));
  if (txHash) { db.pendingOwnerWallet = newOwner; $('inputNewPlatformOwner').value = ''; scheduleSaveState(); renderOwnerPanel(); showToast(t('owner_transfer_ok_title'), t('owner_transfer_ok_msg', { addr: newOwner }), "success", txHash); }
}

async function ownerCancelPendingOwnership() {
  const txHash = await trySendOnChainTx("cancelPendingOwnership", [], "0", t('owner_cancel_tx'));
  if (txHash) { db.pendingOwnerWallet = ""; scheduleSaveState(); renderOwnerPanel(); showToast(t('owner_cancel_ok_title'), t('owner_cancel_ok_msg'), "info", txHash); }
}

// Cloudflare Workers + D1 Free Tier official quotas
const CF_D1_FREE_STORAGE_BYTES = 500 * 1024 * 1024; // 500 MB / database
const CF_FREE_DAILY_REQUESTS = 100000;
const CF_D1_FREE_DAILY_READS = 5000000;
const CF_D1_FREE_DAILY_WRITES = 100000;
const CF_EST_BYTES_PER_LOG_ROW = 2048; // ~1.25 KB payload JSON + SQLite page & index overhead
const CF_CRON_PER_DAY_EST = 1440; // Cron per 1 menit
const OWNER_QUOTA_PROBE_TTL_MS = 60000;

let _ownerLastHealthProbe = null;
let _ownerQuotaProbeInFlight = false;
let _ownerQuotaToastKey = '';

function evaluateCloudflareFreeQuota(healthData) {
  const totalLogs = Math.max(0, Number(healthData?.totalIndexedLogs || 0));
  const rawDbBytes = Number(healthData?.dbSizeBytes ?? healthData?.quota?.dbSizeBytes ?? healthData?.d1SizeBytes);
  const hasExactDbSize = Number.isFinite(rawDbBytes) && rawDbBytes >= 0;
  const usedStorageBytes = hasExactDbSize ? rawDbBytes : (totalLogs * CF_EST_BYTES_PER_LOG_ROW);
  const storagePct = Math.min(100, (usedStorageBytes / CF_D1_FREE_STORAGE_BYTES) * 100);
  const storageRemainPct = Math.max(0, 100 - storagePct);
  const storageUsedMb = usedStorageBytes / (1024 * 1024);
  const storageRemainMb = Math.max(0, 500 - storageUsedMb);
  const estRemainingLogs = Math.max(0, Math.floor((CF_D1_FREE_STORAGE_BYTES - usedStorageBytes) / CF_EST_BYTES_PER_LOG_ROW));

  const pickNum = (...vals) => {
    for (const v of vals) {
      if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0) return Number(v);
    }
    return null;
  };
  const dailyReq = pickNum(healthData?.dailyRequests, healthData?.quota?.dailyRequests, healthData?.requestsToday);
  const dailyRead = pickNum(healthData?.dailyRowsRead, healthData?.quota?.dailyRowsRead, healthData?.rowsReadToday);
  const dailyWrite = pickNum(healthData?.dailyRowsWritten, healthData?.quota?.dailyRowsWritten, healthData?.rowsWrittenToday);

  const reqPct = dailyReq !== null ? Math.min(100, (dailyReq / CF_FREE_DAILY_REQUESTS) * 100) : Math.min(100, (CF_CRON_PER_DAY_EST / CF_FREE_DAILY_REQUESTS) * 100);
  const readPct = dailyRead !== null ? Math.min(100, (dailyRead / CF_D1_FREE_DAILY_READS) * 100) : null;
  const writePct = dailyWrite !== null ? Math.min(100, (dailyWrite / CF_D1_FREE_DAILY_WRITES) * 100) : null;

  const pctCandidates = [storagePct];
  if (dailyReq !== null) pctCandidates.push(reqPct);
  if (readPct !== null) pctCandidates.push(readPct);
  if (writePct !== null) pctCandidates.push(writePct);
  const peakPct = Math.max(...pctCandidates);
  const minRemainPct = Math.max(0, 100 - peakPct);

  const workerContract = String(healthData?.contractAddress || '').trim();
  const contractMismatch = Boolean(workerContract && workerContract.toLowerCase() !== SHIDOGUARD_CONTRACT_ADDRESS.toLowerCase());
  const workerErr = String(healthData?.lastError || '').trim();

  let level = 'ok';
  if (peakPct >= 90 || contractMismatch) level = 'critical';
  else if (peakPct >= 75 || workerErr) level = 'warning';

  return {
    totalLogs, hasExactDbSize, usedStorageBytes, storagePct, storageRemainPct, storageUsedMb, storageRemainMb, estRemainingLogs,
    dailyReq, reqPct, dailyRead, readPct, dailyWrite, writePct,
    peakPct, minRemainPct, contractMismatch, workerContract, workerErr, level
  };
}

function getQuotaBarClass(pct, fallbackCls = 'bg-emerald-400') {
  if (pct >= 90) return 'bg-rose-500';
  if (pct >= 75) return 'bg-amber-400';
  return fallbackCls;
}

function renderOwnerIndexerQuotaUI(healthData, allowToast = false) {
  const badgeEl = $('badgeOwnerQuotaHealth');
  const alertBox = $('boxOwnerQuotaAlert');
  if (!healthData) {
    if (badgeEl) {
      badgeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800 text-slate-400';
      badgeEl.textContent = '-';
    }
    if (alertBox) alertBox.classList.add('hidden');
    return;
  }
  const q = evaluateCloudflareFreeQuota(healthData);
  const loc = getAppLocale();
  const fmtPct = v => (v > 0 && v < 0.01) ? '<0.01' : v.toFixed(2);

  if (badgeEl) {
    if (q.level === 'critical') {
      badgeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40';
      badgeEl.textContent = t('owner_quota_badge_crit', { rem: fmtPct(q.minRemainPct) });
    } else if (q.level === 'warning') {
      badgeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40';
      badgeEl.textContent = t('owner_quota_badge_warn', { rem: fmtPct(q.minRemainPct) });
    } else {
      badgeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
      badgeEl.textContent = t('owner_quota_badge_ok', { rem: fmtPct(q.minRemainPct) });
    }
  }

  if ($('lblOwnerQuotaStorageVal')) {
    const valCls = q.storagePct >= 90 ? 'text-rose-400' : (q.storagePct >= 75 ? 'text-amber-300' : 'text-emerald-400');
    $('lblOwnerQuotaStorageVal').className = `font-mono ${valCls} font-bold tabular-nums text-right`;
    $('lblOwnerQuotaStorageVal').textContent = t('owner_quota_pct_pair', { used: fmtPct(q.storagePct), rem: fmtPct(q.storageRemainPct) });
  }
  if ($('barOwnerQuotaStorage')) {
    $('barOwnerQuotaStorage').className = `h-full ${getQuotaBarClass(q.storagePct, 'bg-emerald-400')} transition-all duration-300`;
    $('barOwnerQuotaStorage').style.width = `${Math.max(q.storagePct > 0 ? 1.5 : 0, Math.min(100, q.storagePct)).toFixed(2)}%`;
  }
  if ($('lblOwnerQuotaStorageSub')) {
    const modeTag = t(q.hasExactDbSize ? 'owner_quota_mode_exact' : 'owner_quota_mode_est');
    const mbUsed = q.storageUsedMb < 0.01 && q.usedStorageBytes > 0 ? '<0.01' : q.storageUsedMb.toFixed(2);
    $('lblOwnerQuotaStorageSub').textContent = t('owner_quota_storage_sub', {
      mode: modeTag,
      mb: mbUsed,
      logs: q.totalLogs.toLocaleString(loc),
      capLeft: q.estRemainingLogs.toLocaleString(loc)
    });
  }

  if ($('lblOwnerQuotaReqVal')) {
    if (q.dailyReq !== null) {
      $('lblOwnerQuotaReqVal').textContent = `${q.dailyReq.toLocaleString(loc)} / 100.000 (${fmtPct(q.reqPct)}%) · ${t('owner_quota_rem_short', { rem: fmtPct(100 - q.reqPct) })}`;
    } else {
      $('lblOwnerQuotaReqVal').textContent = t('owner_quota_req_cron_est', { cron: CF_CRON_PER_DAY_EST.toLocaleString(loc), pct: q.reqPct.toFixed(2) });
    }
  }
  if ($('barOwnerQuotaReq')) {
    $('barOwnerQuotaReq').className = `h-full ${getQuotaBarClass(q.reqPct, 'bg-sky-400')} transition-all duration-300`;
    $('barOwnerQuotaReq').style.width = `${Math.max(1.5, Math.min(100, q.reqPct)).toFixed(2)}%`;
  }

  if ($('lblOwnerQuotaReadVal')) {
    $('lblOwnerQuotaReadVal').textContent = q.dailyRead !== null
      ? `${q.dailyRead.toLocaleString(loc)} (${fmtPct(q.readPct)}% · ${t('owner_quota_rem_short', { rem: fmtPct(100 - q.readPct) })})`
      : t('owner_quota_worker_unreported');
  }
  if ($('lblOwnerQuotaWriteVal')) {
    $('lblOwnerQuotaWriteVal').textContent = q.dailyWrite !== null
      ? `${q.dailyWrite.toLocaleString(loc)} (${fmtPct(q.writePct)}% · ${t('owner_quota_rem_short', { rem: fmtPct(100 - q.writePct) })})`
      : t('owner_quota_worker_unreported');
  }
  if ($('lblOwnerQuotaDailyNote')) {
    const allLive = q.hasExactDbSize && q.dailyReq !== null && q.dailyRead !== null && q.dailyWrite !== null;
    $('lblOwnerQuotaDailyNote').textContent = t(allLive ? 'owner_quota_note_live' : 'owner_quota_note_partial');
  }

  if (alertBox) {
    const iconEl = $('iconOwnerQuotaAlert');
    const titleEl = $('lblOwnerQuotaAlertTitle');
    const msgEl = $('lblOwnerQuotaAlertMsg');
    if (q.level === 'ok') {
      alertBox.classList.add('hidden');
      _ownerQuotaToastKey = '';
    } else {
      const isCrit = q.level === 'critical';
      alertBox.className = `rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg ${isCrit ? 'bg-rose-500/15 border-rose-500/45' : 'bg-amber-500/15 border-amber-500/40'}`;
      if (iconEl) iconEl.className = `fa-solid ${isCrit ? 'fa-circle-exclamation text-rose-400' : 'fa-triangle-exclamation text-amber-300'} text-base mt-0.5 shrink-0`;
      let alertTitle = '';
      let alertMsg = '';
      if (q.contractMismatch) {
        alertTitle = t('owner_idx_test_fail_title');
        alertMsg = t('owner_idx_contract_mismatch', { got: q.workerContract, expected: SHIDOGUARD_CONTRACT_ADDRESS });
      } else if (q.peakPct >= 90) {
        alertTitle = t('owner_quota_alert_crit_title', { used: fmtPct(q.peakPct), rem: fmtPct(q.minRemainPct) });
        alertMsg = t('owner_quota_alert_crit_msg', { rem: fmtPct(q.minRemainPct) });
      } else if (q.peakPct >= 75) {
        alertTitle = t('owner_quota_alert_warn_title', { used: fmtPct(q.peakPct), rem: fmtPct(q.minRemainPct) });
        alertMsg = t('owner_quota_alert_warn_msg', { rem: fmtPct(q.minRemainPct) });
      } else if (q.workerErr) {
        alertTitle = t('owner_quota_alert_err_title');
        alertMsg = q.workerErr;
      }
      if (titleEl) titleEl.textContent = alertTitle;
      if (msgEl) msgEl.textContent = alertMsg;
      if (allowToast && alertTitle) {
        const key = `${q.level}:${Math.floor(q.peakPct)}:${q.contractMismatch ? 1 : 0}:${q.workerErr}`;
        if (_ownerQuotaToastKey !== key) {
          _ownerQuotaToastKey = key;
          showToast(alertTitle, alertMsg, isCrit ? 'error' : 'warning');
        }
      }
    }
  }
}

async function refreshOwnerIndexerQuota(force = false) {
  const url = ($('inputOwnerIndexerUrl')?.value || '').trim() || getEffectiveIndexerUrl(null);
  if (!url || !/^https?:\/\/.+/i.test(url)) return;
  if (_ownerLastHealthProbe && (Date.now() - _ownerLastHealthProbe.at) < OWNER_QUOTA_PROBE_TTL_MS && !force) {
    renderOwnerIndexerQuotaUI(_ownerLastHealthProbe.data, false);
    return;
  }
  if (_ownerQuotaProbeInFlight && !force) return;
  _ownerQuotaProbeInFlight = true;
  try {
    const healthUrl = toIndexerHealthUrl(url);
    const resp = await fetch(healthUrl, { cache: 'no-store' });
    const data = await resp.json();
    if (resp.ok && data?.ok) {
      _ownerLastHealthProbe = { data, at: Date.now(), url: healthUrl };
      renderOwnerIndexerQuotaUI(data, true);
      const statusEl = $('lblOwnerIndexerStatus');
      if (statusEl && !statusEl.dataset.tested) {
        const loc = getAppLocale();
        const blockFmt = Number(data.lastSyncedBlock || 0).toLocaleString(loc);
        const logsFmt = Number(data.totalIndexedLogs || 0).toLocaleString(loc);
        statusEl.className = 'text-[11px] font-mono text-emerald-400 break-all';
        statusEl.textContent = t('owner_idx_test_ok_status', { block: blockFmt, logs: logsFmt });
      }
    }
  } catch (_) {
  } finally {
    _ownerQuotaProbeInFlight = false;
  }
}

function renderOwnerPanel() {
  const list = Object.values(db.companies);
  $('lblOwnerCompCount').innerText = t('owner_comp_count', { count: list.length });
  $('lblOwnerActiveFee').innerText = `${(db.platformFeeBps / 100).toFixed(1)}%`;
  $('lblOwnerFeeBalance').innerText = `${Number(db.platformFeeBalance || 0).toFixed(4)} SHIDO`;
  $('lblOwnerRevenue').innerText = `${Number(db.totalPlatformRevenue || 0).toFixed(4)} SHIDO`;
  $('lblOwnerEscrowTotal').innerText = `${Number(db.totalGasTanksEscrowed || 0).toFixed(4)} SHIDO`;
  $('lblCurrentOwnerAddr').innerText = db.ownerWallet || "-";
  const hasPending = Boolean(db.pendingOwnerWallet && db.pendingOwnerWallet !== ethers.ZeroAddress);
  $('boxPendingOwnerInfo').classList.toggle('hidden', !hasPending);
  if (hasPending) $('lblPendingOwnerAddr').innerText = db.pendingOwnerWallet;
  const pct = db.platformFeeBps / 100;
  $('sliderPlatformFee').value = pct;
  previewOwnerFee(pct);
  const idxInput = $('inputOwnerIndexerUrl');
  const activeIdxUrl = getEffectiveIndexerUrl(null);
  if (idxInput && document.activeElement !== idxInput) idxInput.value = activeIdxUrl;
  const idxStatus = $('lblOwnerIndexerStatus');
  if (idxStatus && !idxStatus.dataset.tested) {
    idxStatus.textContent = activeIdxUrl ? t('owner_indexer_active', { url: activeIdxUrl }) : t('owner_indexer_none');
  }
  const rpcInput = $('inputOwnerRpcUrl');
  const activeCustomRpc = typeof getCustomRpcUrl === 'function' ? getCustomRpcUrl() : '';
  if (rpcInput && document.activeElement !== rpcInput) rpcInput.value = activeCustomRpc;
  const rpcStatus = $('lblOwnerRpcStatus');
  if (rpcStatus && !rpcStatus.dataset.tested) {
    rpcStatus.textContent = activeCustomRpc
      ? t('owner_rpc_active_custom', { url: activeCustomRpc })
      : t('owner_rpc_active_public', { url: typeof SHIDO_RPC_URL !== 'undefined' ? SHIDO_RPC_URL : SHIDO_RPC_URLS[0] });
  }
  const onTail = Number(db.onlineRefundTailGas ?? 19310);
  const btTail = Number(db.batchRefundTailGas ?? 17650);
  if ($('lblOwnerTailGasCurrent')) {
    $('lblOwnerTailGasCurrent').textContent = t('owner_tail_cur_fmt', { online: onTail, batch: btTail });
  }
  const onEl = $('inputOwnerOnlineTailGas');
  const btEl = $('inputOwnerBatchTailGas');
  if (onEl && document.activeElement !== onEl) onEl.value = onTail;
  if (btEl && document.activeElement !== btEl) btEl.value = btTail;
  const pMode = Number(db.protocolMode ?? 0);
  const modeLabels = [t('owner_proto_opt_0'), t('owner_proto_opt_1'), t('owner_proto_opt_2')];
  if ($('lblOwnerProtocolModeCurrent')) {
    $('lblOwnerProtocolModeCurrent').textContent = t('owner_proto_cur_fmt', { label: modeLabels[pMode] || modeLabels[0] });
  }
  const protoSel = $('selectOwnerProtocolMode');
  if (protoSel && document.activeElement !== protoSel) protoSel.value = String(pMode);
  $('ownerCompaniesTable').innerHTML = list.map(c =>
    `<tr class="hover:bg-slate-900/40"><td class="py-3 px-3"><span class="font-mono text-amber-400 font-bold block">${escapeHtml(c.id)}</span><span class="font-semibold text-white">${escapeHtml(c.name)}</span></td><td class="py-3 px-3 font-mono text-emerald-400">${escapeHtml(c.adminWallet)}</td><td class="py-3 px-3 text-slate-300">${escapeHtml(t('owner_shift_col', { mode: c.shiftRule?.mode || 2 }))}</td><td class="py-3 px-3 font-mono text-emerald-400">${Number(c.gasTank || 0).toFixed(4)} SHIDO</td><td class="py-3 px-3 text-right"><button onclick="openCompanyAdminPanel('${escapeJsAttr(c.id)}')" class="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-lg text-[11px] font-bold">${escapeHtml(t('owner_open_admin_btn'))}</button></td></tr>`
  ).join('');
  refreshOwnerIndexerQuota(false);
}

function ownerSavePlatformIndexerUrl() {
  const raw = ($('inputOwnerIndexerUrl')?.value || '').trim();
  const normalized = raw ? normalizeIndexerLogsUrl(raw) : '';
  if (raw && !normalized) {
    return showToast(t('owner_idx_bad_url'), t('owner_idx_bad_url_local_msg'), "warning");
  }
  db.platformIndexerUrl = normalized;
  _ownerLastHealthProbe = null;
  if ($('inputOwnerIndexerUrl')) $('inputOwnerIndexerUrl').value = normalized || getEffectiveIndexerUrl(null);
  scheduleSaveState();
  const idxStatus = $('lblOwnerIndexerStatus');
  if (idxStatus) {
    delete idxStatus.dataset.tested;
    const eff = getEffectiveIndexerUrl(null);
    idxStatus.className = 'text-[11px] font-mono text-emerald-300 break-all';
    idxStatus.textContent = eff ? t('owner_idx_local_saved_status', { url: eff }) : t('owner_idx_local_reset_status');
  }
  showToast(
    t(normalized ? 'owner_idx_local_saved_title' : 'owner_idx_local_reset_title'),
    t(normalized ? 'owner_idx_local_saved_msg' : 'owner_idx_local_reset_msg'),
    "success"
  );
  refreshOwnerIndexerQuota(true);
}

async function ownerTestPlatformIndexer() {
  const raw = ($('inputOwnerIndexerUrl')?.value || '').trim() || getEffectiveIndexerUrl(null);
  if (!raw || !/^https?:\/\/.+/i.test(raw)) {
    return showToast(t('owner_idx_empty_title'), t('owner_idx_empty_health_msg'), "warning");
  }
  const btn = $('btnOwnerTestIndexer');
  const statusEl = $('lblOwnerIndexerStatus');
  const healthUrl = toIndexerHealthUrl(raw);
  if (btn) { btn.disabled = true; btn.textContent = t('owner_idx_testing'); }
  try {
    const resp = await fetch(healthUrl, { cache: 'no-store' });
    const data = await resp.json();
    if (!resp.ok || !data?.ok) throw new Error(data?.error || `HTTP ${resp.status}`);
    _ownerLastHealthProbe = { data, at: Date.now(), url: healthUrl };
    renderOwnerIndexerQuotaUI(data, true);
    const workerContract = String(data.contractAddress || '').trim();
    if (workerContract && workerContract.toLowerCase() !== SHIDOGUARD_CONTRACT_ADDRESS.toLowerCase()) {
      throw new Error(t('owner_idx_contract_mismatch', { got: workerContract, expected: SHIDOGUARD_CONTRACT_ADDRESS }));
    }
    const loc = getAppLocale();
    const blockFmt = Number(data.lastSyncedBlock || 0).toLocaleString(loc);
    const logsFmt = Number(data.totalIndexedLogs || 0).toLocaleString(loc);
    if (statusEl) {
      statusEl.dataset.tested = '1';
      statusEl.className = 'text-[11px] font-mono text-emerald-400 break-all';
      statusEl.textContent = t('owner_idx_test_ok_status', { block: blockFmt, logs: logsFmt });
    }
    showToast(t('owner_idx_test_ok_title'), t('owner_idx_test_ok_msg', { block: blockFmt, logs: logsFmt }), "success");
  } catch (err) {
    if (statusEl) {
      statusEl.dataset.tested = '1';
      statusEl.className = 'text-[11px] font-mono text-rose-400 break-all';
      statusEl.textContent = t('owner_idx_test_fail_status', { err: err?.message || t('owner_idx_test_no_resp') });
    }
    showToast(t('owner_idx_test_fail_title'), err?.message || t('owner_idx_test_fail_hint'), "error");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = t('owner_indexer_test'); }
  }
}

function ownerSavePlatformRpcUrl() {
  const raw = ($('inputOwnerRpcUrl')?.value || '').trim();
  const normalized = raw ? normalizeRpcEndpointUrl(raw) : '';
  if (raw && !normalized) {
    return showToast(t('owner_rpc_bad_url'), t('owner_rpc_bad_url_msg'), "warning");
  }
  db.platformRpcUrl = normalized;
  try {
    if (normalized) localStorage.setItem(CUSTOM_RPC_KEY, normalized);
    else localStorage.removeItem(CUSTOM_RPC_KEY);
  } catch (_) {}
  if (typeof resetRpcProviderSelection === 'function') resetRpcProviderSelection();
  if ($('inputOwnerRpcUrl')) $('inputOwnerRpcUrl').value = normalized;
  scheduleSaveState();
  const rpcStatus = $('lblOwnerRpcStatus');
  if (rpcStatus) {
    delete rpcStatus.dataset.tested;
    rpcStatus.className = 'text-[11px] font-mono text-sky-300 break-all';
    rpcStatus.textContent = normalized
      ? t('owner_rpc_active_custom', { url: normalized })
      : t('owner_rpc_reset_status');
  }
  showToast(
    t(normalized ? 'owner_rpc_saved_title' : 'owner_rpc_reset_title'),
    t(normalized ? 'owner_rpc_saved_msg' : 'owner_rpc_reset_msg'),
    "success"
  );
}

async function ownerTestPlatformRpc() {
  const raw = ($('inputOwnerRpcUrl')?.value || '').trim() || (typeof getEffectiveShidoRpcUrls === 'function' ? getEffectiveShidoRpcUrls()[0] : SHIDO_RPC_URL);
  const url = normalizeRpcEndpointUrl(raw);
  if (!url) {
    return showToast(t('owner_rpc_bad_url'), t('owner_rpc_bad_url_msg'), "warning");
  }
  const btn = $('btnOwnerTestRpc');
  const statusEl = $('lblOwnerRpcStatus');
  if (btn) { btn.disabled = true; btn.textContent = t('owner_idx_testing'); }
  try {
    const t0 = performance.now();
    const { blockNumber } = await probeRpcUrl(url, 5000);
    const ms = Math.max(1, Math.round(performance.now() - t0));
    const blockFmt = Number(blockNumber || 0).toLocaleString(getAppLocale());
    if (statusEl) {
      statusEl.dataset.tested = '1';
      statusEl.className = 'text-[11px] font-mono text-emerald-400 break-all';
      statusEl.textContent = t('owner_rpc_test_ok_status', { block: blockFmt, ms });
    }
    showToast(t('owner_rpc_test_ok_title'), t('owner_rpc_test_ok_msg', { block: blockFmt, ms }), "success");
  } catch (err) {
    if (statusEl) {
      statusEl.dataset.tested = '1';
      statusEl.className = 'text-[11px] font-mono text-rose-400 break-all';
      statusEl.textContent = t('owner_rpc_test_fail_status', { err: err?.message || t('owner_idx_test_no_resp') });
    }
    showToast(t('owner_rpc_test_fail_title'), err?.message || t('owner_rpc_test_fail_hint'), "error");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = t('owner_rpc_test'); }
  }
}

function ownerUseRecommendedTailGas() {
  if ($('inputOwnerOnlineTailGas')) $('inputOwnerOnlineTailGas').value = 19310;
  if ($('inputOwnerBatchTailGas')) $('inputOwnerBatchTailGas').value = 17650;
}

async function ownerSaveRefundTailGas() {
  const onVal = parseInt($('inputOwnerOnlineTailGas')?.value, 10);
  const btVal = parseInt($('inputOwnerBatchTailGas')?.value, 10);
  if (isNaN(onVal) || onVal < 0 || onVal > 30000 || isNaN(btVal) || btVal < 0 || btVal > 30000) {
    return showToast(t('common_invalid_value'), t('owner_tail_invalid_msg'), "warning");
  }
  if (onVal === Number(db.onlineRefundTailGas) && btVal === Number(db.batchRefundTailGas)) {
    return showToast(t('common_no_changes'), t('owner_tail_same_msg'), "info");
  }
  const btn = $('btnOwnerSaveTailGas');
  if (btn) btn.disabled = true;
  try {
    const txHash = await trySendOnChainTx(
      "setRefundTailGas",
      [onVal, btVal],
      "0",
      t('owner_tail_tx', { online: onVal, batch: btVal })
    );
    if (txHash) {
      db.onlineRefundTailGas = onVal;
      db.batchRefundTailGas = btVal;
      scheduleSaveState();
      renderOwnerPanel();
      showToast(t('owner_tail_saved_title'), t('owner_tail_saved_msg', { online: onVal, batch: btVal }), "success", txHash);
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function ownerSaveProtocolMode() {
  const raw = parseInt($('selectOwnerProtocolMode')?.value, 10);
  if (isNaN(raw) || raw < 0 || raw > 2) {
    return showToast(t('common_invalid_value'), t('owner_proto_invalid_msg'), "warning");
  }
  const curMode = Number(db.protocolMode ?? 0);
  if (raw === curMode) {
    return showToast(t('common_no_changes'), t('owner_proto_same_msg'), "info");
  }
  const modeLabels = [t('owner_proto_opt_0'), t('owner_proto_opt_1'), t('owner_proto_opt_2')];
  const btn = $('btnOwnerSaveProtocolMode');
  if (btn) btn.disabled = true;
  try {
    const txHash = await trySendOnChainTx(
      "setProtocolMode",
      [raw],
      "0",
      t('owner_proto_tx', { mode: raw, label: modeLabels[raw] || String(raw) })
    );
    if (txHash) {
      db.protocolMode = raw;
      scheduleSaveState();
      renderOwnerPanel();
      showToast(t('owner_proto_saved_title'), t('owner_proto_saved_msg', { label: modeLabels[raw] || String(raw) }), "success", txHash);
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}


