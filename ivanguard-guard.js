// =========================================================================
// MySatpam.com — IvanGuard Enterprise V7.0 · Guard Login & Patrol Module
// =========================================================================
// =========================================================================
// 9. PORTAL HP SEKURITI (MODE MULTI-PERUSAHAAN TERTUTUP)
// =========================================================================
function renderGuardLoginTenantUI() {
  const banner = $('guardLockedTenantBanner');
  const compWrap = $('guardCompInputWrapper');
  const compInput = $('guardLoginCompInput');
  const hasLock = Boolean(lockedTenant?.id && EVM_ADDR_RE.test(String(lockedTenant?.adminWallet || '')));
  if (banner) banner.classList.toggle('hidden', !hasLock);
  if (compWrap) compWrap.classList.toggle('hidden', hasLock);
  if (hasLock) {
    const comp = db.companies[lockedTenant.id];
    if ($('lblGuardLockedTenantName')) {
      $('lblGuardLockedTenantName').innerText = comp ? getCompanyDisplayName(comp) : (lockedTenant.heroCompanyName || lockedTenant.headerBujpName || lockedTenant.name || lockedTenant.id);
    }
    if (compInput) compInput.value = lockedTenant.id;
  }
  if ($('lblGuardPrivacyHint')) {
    $('lblGuardPrivacyHint').innerHTML = hasLock
      ? t('guard_privacy_hint_locked_login_html')
      : t('guard_privacy_hint_open_html');
  }
}

/** Inserts or updates a verified on-chain guard or leader account in company state. */
function upsertGuardOrLeaderRecord(comp, user, gData) {
  const isLeader = gData.role === 'pimpinan';
  if (isLeader) {
    if (!Array.isArray(comp.leaders)) comp.leaders = [];
    let leader = comp.leaders.find(l => l.username.toLowerCase() === user);
    if (!leader) {
      leader = {
        username: user,
        name: gData.name || user,
        role: 'pimpinan',
        dutyUpdatedAt: Number(gData.dutyUpdatedAt || 0),
        stealthAddress: gData.activeWallet
      };
      comp.leaders.push(leader);
    } else {
      leader.role = 'pimpinan';
      leader.stealthAddress = gData.activeWallet;
      leader.name = gData.name || leader.name;
    }
    return leader;
  }
  let guard = comp.guards.find(g => g.username.toLowerCase() === user);
  if (!guard) {
    guard = {
      username: user,
      name: gData.name || user,
      role: 'guard',
      dutyType: Number(gData.dutyType || 0),
      currentZoneId: gData.currentZoneId !== ethers.ZeroHash ? gData.currentZoneId : "",
      currentPostId: gData.currentPostId !== ethers.ZeroHash ? gData.currentPostId : "",
      dutyUpdatedAt: Number(gData.dutyUpdatedAt || 0),
      stealthAddress: gData.activeWallet
    };
    comp.guards.push(guard);
  } else {
    guard.role = 'guard';
    guard.stealthAddress = gData.activeWallet;
    guard.name = gData.name || guard.name;
  }
  return guard;
}

/** Finds the preferred Patrol Command Post NFC tag for a zone (falling back to any company Posko tag). */
function findCompPoskoTag(comp, zoneId) {
  if (!comp?.nfcs?.length) return null;
  let fallback = null;
  for (const n of comp.nfcs) {
    if (!isPoskoTag(n)) continue;
    if (!zoneId || n.zoneId === zoneId) return n;
    if (!fallback) fallback = n;
  }
  return fallback;
}

async function verifyGuardDirectlyOnChain(comp, user, pass) {
  if (!comp?.adminWallet || !EVM_ADDR_RE.test(comp.adminWallet)) return null;
  try {
    const prov = browserProvider || await ensureWorkingRpcProvider(false);
    const derivedAddr = deriveStealthWallet(comp.id, user, pass).address.toLowerCase();
    const gData = await fetchGuardRecordCompat(prov, comp.adminWallet, toBytes32(user));
    if (!gData?.isActive || !gData?.activeWallet) return null;
    if (String(gData.activeWallet).toLowerCase() !== derivedAddr) return null;
    return upsertGuardOrLeaderRecord(comp, user, gData);
  } catch (_) {
    return null;
  }
}

async function resolvePrivateGuardLoginOnChain(rawCompInput, user, pass) {
  try {
    const prov = browserProvider || await ensureWorkingRpcProvider(false);
    const readC = getContract(prov);
    const userHash = toBytes32(user);
    const cleanInput = String(rawCompInput || '').trim();
    const upperCode = cleanInput.toUpperCase().replace(/\s+/g, '_');

    // 1) Jika satpam memasukkan langsung alamat wallet Admin (0x...), cek hanya 1 perusahaan itu
    const normInputAddr = normalizeEvmAddress(cleanInput);
    if (normInputAddr) {
      const { cData, snap } = await fetchCompanyHeaderCompat(prov, normInputAddr);
      if (!cData?.isRegistered) return null;
      const fallbackCode = `PT_${normInputAddr.slice(2, 8).toUpperCase()}`;
      const derived = deriveStealthWallet(fallbackCode, user, pass).address.toLowerCase();
      const gData = await fetchGuardRecordCompat(prov, normInputAddr, userHash);
      if (!gData?.isActive || String(gData.activeWallet || '').toLowerCase() !== derived) return null;
      const comp = createEmptyCompany(fallbackCode, cData.name || fallbackCode, normInputAddr);
      if (snap) applyCompanySnapshotV6(comp, snap);
      else applyCompanyHeaderFromChain(comp, cData);
      return { comp, guard: upsertGuardOrLeaderRecord(comp, user, gData) };
    }

    // 2) Verifikasi kriptografis paralel per batch (8 PT/batch) dengan paginasi V7 & early exit
    const stealthAddr = deriveStealthWallet(upperCode, user, pass).address;
    const regList = await fetchRegisteredCompaniesCompat(readC);
    const BATCH_SIZE = 8;
    let matchedAddr = null;
    for (let i = 0; i < regList.length && !matchedAddr; i += BATCH_SIZE) {
      const chunk = regList.slice(i, i + BATCH_SIZE);
      const checks = await Promise.all(chunk.map(async addr => {
        const [mappedUserHash, mappedLeaderHash] = await Promise.all([
          withTimeout(readC.walletToUsernameHash(addr, stealthAddr), 6000).catch(() => ethers.ZeroHash),
          withTimeout(readC.leaderWalletToHash(addr, stealthAddr), 6000).catch(() => ethers.ZeroHash)
        ]);
        if (mappedUserHash && mappedUserHash.toLowerCase() === userHash.toLowerCase()) return addr;
        if (mappedLeaderHash && mappedLeaderHash.toLowerCase() === userHash.toLowerCase()) return addr;
        return null;
      }));
      matchedAddr = checks.find(Boolean) || null;
    }
    if (matchedAddr) {
      const [hdr, gData] = await Promise.all([
        fetchCompanyHeaderCompat(prov, matchedAddr),
        fetchGuardRecordCompat(prov, matchedAddr, userHash)
      ]);
      if (hdr.cData?.isRegistered && gData?.isActive) {
        const comp = createEmptyCompany(upperCode, hdr.cData.name || upperCode, matchedAddr);
        if (hdr.snap) applyCompanySnapshotV6(comp, hdr.snap);
        else applyCompanyHeaderFromChain(comp, hdr.cData);
        return { comp, guard: upsertGuardOrLeaderRecord(comp, user, gData) };
      }
    }
  } catch (_) {}
  return null;
}

async function guardLogin() {
  const rawComp = lockedTenant?.id ? lockedTenant.id : String($('guardLoginCompInput')?.value || '').trim();
  const user = String($('guardLoginUser')?.value || '').trim().toLowerCase();
  const pass = String($('guardLoginPass')?.value || '').trim();
  if (!rawComp || !user || !pass) return showToast(t('guard_login_title_fail'), t('guard_login_missing_all'), "warning");

  const btn = $('btnGuardLoginSubmit');
  const prevBtnHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-2"></i>${escapeHtml(t('guard_login_verifying'))}`;
  }

  try {
    const rawLower = rawComp.toLowerCase();
    let comp = lockedTenant?.id
      ? db.companies[lockedTenant.id]
      : Object.values(db.companies).find(c => c.id.toLowerCase() === rawLower || c.name.toLowerCase() === rawLower || c.adminWallet?.toLowerCase() === rawLower);
    let guard = comp
      ? ((comp.guards || []).find(g => g.username.toLowerCase() === user) || (comp.leaders || []).find(l => l.username.toLowerCase() === user))
      : null;

    if (comp && guard?.stealthAddress) {
      if (deriveStealthWallet(comp.id, user, pass).address.toLowerCase() !== guard.stealthAddress.toLowerCase()) {
        guard = null;
      }
    } else if (comp && comp.adminWallet) {
      guard = await verifyGuardDirectlyOnChain(comp, user, pass);
    }

    if (!comp && !lockedTenant?.id) {
      const resolved = await resolvePrivateGuardLoginOnChain(rawComp, user, pass);
      if (resolved?.comp && resolved?.guard) {
        comp = resolved.comp;
        guard = resolved.guard;
        db.companies[comp.id] = comp;
      }
    }

    if (!comp || !guard) {
      return showToast(t('guard_login_title_fail'), t('guard_login_invalid_creds'), "error");
    }

    // Kunci HP ini secara otomatis ke perusahaan satpam yang berhasil login (tertutup dari PT lain)
    if (comp.adminWallet) {
      saveLockedTenant({
        id: comp.id,
        adminWallet: comp.adminWallet,
        name: comp.name,
        headerBujpName: comp.headerBujpName,
        headerBujpLogoUrl: comp.headerBujpLogoUrl,
        heroCompanyName: comp.heroCompanyName,
        heroCompanyLogoUrl: comp.heroCompanyLogoUrl
      });
    }
    guard.username = String(guard.username || user).trim().toLowerCase();
    const accountRole = guard.role === 'pimpinan' ? 'pimpinan' : 'guard';
    const stealthWallet = deriveStealthWallet(comp.id, guard.username, pass);
    guard.stealthAddress = guard.stealthAddress || stealthWallet.address;
    saveGuardSession({
      compId: comp.id,
      authCompId: comp.id,
      adminWallet: comp.adminWallet || "",
      username: guard.username,
      guardName: guard.name || guard.username,
      role: accountRole,
      stealthAddress: guard.stealthAddress,
      stealthKey: accountRole === 'pimpinan' ? "" : stealthWallet.privateKey
    });
    enforcePrivateDeviceIsolation();
    saveStateToStorage();

    if ($('guardLoginPass')) $('guardLoginPass').value = '';
    navigateIvgPage(accountRole === 'pimpinan' ? 'pimpinan' : 'satpam');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = prevBtnHtml;
    }
  }
}

function guardLogout() {
  saveGuardSession(null); stopClockTicker();
  if (activeNdefAbortCtrl) { try { activeNdefAbortCtrl.abort(); } catch (_) {} activeNdefAbortCtrl = null; }
  if (activeNdefReader) { activeNdefReader.onreading = null; activeNdefReader.onreadingerror = null; activeNdefReader = null; }
  navigateIvgPage('login');
}

function toggleGuardAccordion(section, forceOpen) {
  const map = {
    manualLocation: { panel: 'panelManualLocation', btn: 'btnToggleManualLocation', icon: 'iconManualLocation' },
    untappedReport: { panel: 'panelUntappedReport', btn: 'btnToggleUntappedReport', icon: 'iconUntappedReport' }
  };
  const cfg = map[section];
  if (!cfg) return;
  const panel = $(cfg.panel);
  const btn = $(cfg.btn);
  const icon = $(cfg.icon);
  if (!panel) return;
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !shouldOpen);
  if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  if (icon) icon.style.transform = shouldOpen ? 'rotate(180deg)' : 'rotate(0deg)';
  if (shouldOpen && section === 'untappedReport') {
    updateManualSelectionPreview();
    updateUntappedCharCount();
    setTimeout(() => $('txtUntappedReason')?.focus(), 40);
  }
}

function updateManualSelectionPreview() {
  const postSel = $('guardManualPost');
  const nfcSel = $('guardManualNfcSelect');
  const postTxt = postSel?.selectedOptions?.[0]?.textContent?.trim() || '';
  const nfcTxt = nfcSel?.selectedOptions?.[0]?.textContent?.trim() || '';
  const combined = [postTxt, nfcTxt].filter(Boolean).join(' · ');
  if ($('lblManualSelectionPreview')) {
    $('lblManualSelectionPreview').innerText = combined || t('guard_manual_pick_all');
  }
  if ($('lblUntappedTargetPreview')) {
    $('lblUntappedTargetPreview').innerText = combined || t('guard_manual_not_selected');
  }
}

function updateUntappedCharCount() {
  const el = $('lblUntappedCharCount');
  const input = $('txtUntappedReason');
  if (!el || !input) return;
  const bytes = utf8ByteLength(input.value || '');
  el.innerText = `${bytes}/256`;
  el.className = bytes > 256 ? 'font-mono text-rose-400 font-semibold tabular-nums' : 'font-mono text-slate-500 tabular-nums';
}

function initGuardSelectors() {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  const guard = findActiveGuard(comp, activeGuardSession);
  if (!comp || !guard) return;
  $('guardManualZone').innerHTML = (comp.zones || []).map(z => `<option value="${escapeAttr(z.id)}" ${z.id === guard.currentZoneId ? 'selected' : ''}>${escapeHtml(z.name)}</option>`).join('');
  onGuardManualZoneChange(guard.currentPostId);
}
function onGuardManualZoneChange(defPostId) {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  if (!comp) return;
  const zId = $('guardManualZone').value;
  $('guardManualPost').innerHTML = (comp.posts || []).filter(p => p.zoneId === zId).map(p => `<option value="${escapeAttr(p.id)}" ${p.id === defPostId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');
  onGuardManualPostChange();
}
function onGuardManualPostChange() {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  if (!comp) return;
  const pId = $('guardManualPost').value;
  $('guardManualNfcSelect').innerHTML = (comp.nfcs || []).filter(n => n.postId === pId).map(n => `<option value="${escapeAttr(n.hash)}">${escapeHtml(n.name)}</option>`).join('');
  updateManualSelectionPreview();
}


function setGuardTapIntent(intent) {
  activeGuardTapIntent = Number(intent || 0);
  const isPoskoMode = activeGuardTapIntent === 2 || activeGuardTapIntent === 3;
  if ($('btnCancelPoskoMode')) {
    $('btnCancelPoskoMode').classList.toggle('hidden', !isPoskoMode);
  }
  if ($('lblTapIntentTitle')) {
    $('lblTapIntentTitle').innerText = activeGuardTapIntent === 2
      ? t('tap_depart_title')
      : (activeGuardTapIntent === 3
        ? t('tap_return_title')
        : t('tap_ready_title'));
  }
  if ($('lblTapIntentHint')) {
    $('lblTapIntentHint').innerText = activeGuardTapIntent === 2
      ? t('guard_intent_depart_hint')
      : (activeGuardTapIntent === 3
        ? t('guard_intent_return_hint')
        : t('tap_ready_hint'));
  }
}

function setGuardPoskoScanMode(intent) {
  setGuardTapIntent(intent);
  showToast(
    t(intent === 2 ? 'guard_posko_toast_depart_title' : 'guard_posko_toast_return_title'),
    t('guard_posko_toast_msg'),
    "info"
  );
}

function openSmartSwitchModal({ serial, nfc, evalRes, targetLabel }) {
  pendingSmartSwitch = { serial, confirmIntent: Number(evalRes.confirmIntent || 1) };
  if ($('lblSmartSwitchTitle')) $('lblSmartSwitchTitle').innerText = evalRes.confirmTitle || t('guard_smart_switch_fallback_title');
  if ($('lblSmartSwitchDetail')) $('lblSmartSwitchDetail').innerText = evalRes.confirmDetail || t('guard_smart_switch_fallback_detail');
  if ($('lblSmartSwitchNfc')) $('lblSmartSwitchNfc').innerText = `${nfc.name} (${formatNfcRoleLabel(nfc)})`;
  if ($('lblSmartSwitchTarget')) $('lblSmartSwitchTarget').innerText = targetLabel || "-";
  $('modalSmartSwitchDuty')?.classList.remove('hidden');
}

function cancelSmartSwitchDuty() {
  pendingSmartSwitch = null;
  $('modalSmartSwitchDuty')?.classList.add('hidden');
}

async function confirmSmartSwitchDuty() {
  const pending = pendingSmartSwitch;
  cancelSmartSwitchDuty();
  if (!pending?.serial) return;
  await executePhysicalNfcTap(pending.serial, pending.confirmIntent || 1);
}

function evaluateGuardNfcTap(comp, guard, nfc, isPhysicallyTapped = true, tapIntent = 0) {
  if (!comp || !guard || !nfc) return { allowed: false, code: "NFC_INACTIVE", message: t('eval_err_invalid_point') };
  const tagType = Number(nfc.tagType ?? 1);
  const role = getNfcRole(nfc);
  const dutyType = Number(guard.dutyType ?? 0);
  const intent = Number(tapIntent ?? 0);
  const getPostName = () => comp.posts.find(p => p.id === nfc.postId)?.name || t('common_post_default');
  const getZoneName = () => comp.zones.find(z => z.id === nfc.zoneId)?.name || t('common_zone_default');
  const getCurPostName = () => comp.posts.find(p => p.id === guard.currentPostId)?.name || t('guard_active_post_default');
  const getCurZoneName = () => comp.zones.find(z => z.id === guard.currentZoneId)?.name || t('guard_active_zone_default');

  // 1. Confirmed Smart Rotation (INTENT_SWITCH_DUTY = 1)
  if (intent === 1) {
    if (!isPhysicallyTapped) return { allowed: false, code: "PHYSICAL_TAP_REQUIRED_FOR_ROTATION", message: t('eval_err_phys_rot_req') };
    if (tagType === 0) return { allowed: false, code: "MASTER_TAG_REQUIRED", message: t('eval_err_sub_not_master', { name: nfc.name }) };
    if (tagType === 2) {
      return { allowed: true, isRotation: true, nextDutyType: 2, nextZoneId: nfc.zoneId, nextPostId: nfc.postId, rotationLabel: t('eval_rot_to_patrol_arrow', { zone: getZoneName() }) };
    }
    return { allowed: true, isRotation: true, nextDutyType: 1, nextZoneId: nfc.zoneId, nextPostId: nfc.postId, rotationLabel: t('eval_rot_to_static_arrow', { post: getPostName() }) };
  }

  // 2. Log Posko Utama Patroli: Berangkat (2) / Pulang (3) termasuk manual Lupa Tap
  if (intent === 2 || intent === 3) {
    if (role !== 'PATROL_POSKO') return { allowed: false, code: "PATROL_MASTER_TAG_REQUIRED", message: t('eval_err_posko_not_match', { name: nfc.name }) };
    if (dutyType === 0) {
      if (!isPhysicallyTapped) return { allowed: false, code: "PHYSICAL_TAP_REQUIRED_FOR_ROTATION", message: t('eval_err_day1_posko_phys') };
      return { allowed: true, isRotation: true, nextDutyType: 2, nextZoneId: nfc.zoneId, nextPostId: nfc.postId, rotationLabel: t('eval_rot_start_patrol_arrow', { zone: getZoneName() }) };
    }
    if (dutyType !== 2) {
      if (isPhysicallyTapped) {
        const zName = getZoneName();
        return {
          allowed: false, needsConfirmation: true, confirmIntent: 1,
          confirmTitle: t('eval_confirm_to_patrol_title', { zone: zName }),
          confirmDetail: t('eval_confirm_to_patrol_detail', { curPost: getCurPostName(), zone: zName })
        };
      }
      return { allowed: false, code: "OUT_OF_GUARD_SCOPE", message: t('eval_err_static_posko_phys') };
    }
    if (guard.currentZoneId && nfc.zoneId !== guard.currentZoneId) {
      const curZoneName = getCurZoneName();
      if (isPhysicallyTapped) {
        const zName = getZoneName();
        return {
          allowed: false, needsConfirmation: true, confirmIntent: 1,
          confirmTitle: t('eval_confirm_patrol_zone_title', { zone: zName }),
          confirmDetail: t('eval_confirm_patrol_zone_detail', { curZone: curZoneName, zone: zName })
        };
      }
      return { allowed: false, code: "OUT_OF_GUARD_SCOPE", message: t('eval_err_posko_out_zone', { curZone: curZoneName }) };
    }
    return { allowed: true, isRotation: false, nextDutyType: 2, nextZoneId: nfc.zoneId, nextPostId: nfc.postId };
  }

  // 3. Scan Harian Normal (INTENT_NORMAL = 0 — Smart Confirmation Opsi 1)
  if (dutyType === 0) {
    if (!isPhysicallyTapped) return { allowed: false, code: "PHYSICAL_TAP_REQUIRED_FOR_ROTATION", message: t('eval_err_no_duty_phys') };
    if (tagType === 0) return { allowed: false, code: "MASTER_TAG_REQUIRED", message: t('eval_err_day1_master_req') };
    if (tagType === 2) return { allowed: true, isRotation: true, nextDutyType: 2, nextZoneId: nfc.zoneId, nextPostId: nfc.postId, rotationLabel: t('eval_rot_start_patrol_arrow', { zone: getZoneName() }) };
    return { allowed: true, isRotation: true, nextDutyType: 1, nextZoneId: nfc.zoneId, nextPostId: nfc.postId, rotationLabel: t('eval_rot_start_static_arrow', { post: getPostName() }) };
  }

  // 3b. Guard PATROLI: hanya tap tagType === 2 (Posko Utama & Titik Patroli Pos) di wilayahnya.
  if (dutyType === 2) {
    if (tagType === 0) return { allowed: false, code: "PATROL_MASTER_ONLY", message: t('eval_err_patrol_sub_tag', { name: nfc.name }) };
    if (tagType === 1) {
      if (isPhysicallyTapped) {
        const pName = getPostName();
        return {
          allowed: false, needsConfirmation: true, confirmIntent: 1,
          confirmTitle: t('eval_confirm_patrol_to_static_title', { post: pName }),
          confirmDetail: t('eval_confirm_patrol_to_static_detail', { curZone: getCurZoneName(), name: nfc.name, post: pName, zone: getZoneName() })
        };
      }
      return { allowed: false, code: "OUT_OF_GUARD_SCOPE", message: t('eval_err_patrol_tap_master_nonphys', { name: nfc.name }) };
    }
    if (guard.currentZoneId && nfc.zoneId !== guard.currentZoneId) {
      const curZoneName = getCurZoneName();
      if (isPhysicallyTapped) {
        const zName = getZoneName();
        return {
          allowed: false, needsConfirmation: true, confirmIntent: 1,
          confirmTitle: t('eval_confirm_patrol_zone_title', { zone: zName }),
          confirmDetail: t('eval_confirm_patrol_zone_detail_switch', { curZone: curZoneName, zone: zName })
        };
      }
      return { allowed: false, code: "OUT_OF_GUARD_SCOPE", message: t('eval_err_point_out_zone', { name: nfc.name, curZone: curZoneName }) };
    }
    return { allowed: true, isRotation: false, nextDutyType: 2, nextZoneId: guard.currentZoneId || nfc.zoneId, nextPostId: nfc.postId };
  }

  // 3c. Guard STATIS belum punya pos aktif
  if (!guard.currentPostId) {
    if (!isPhysicallyTapped) return { allowed: false, code: "PHYSICAL_TAP_REQUIRED_FOR_ROTATION", message: t('eval_err_static_nopost_phys') };
    if (tagType === 2) {
      const zName = getZoneName();
      return {
        allowed: false, needsConfirmation: true, confirmIntent: 1,
        confirmTitle: t('eval_confirm_to_patrol_title', { zone: zName }),
        confirmDetail: t('eval_confirm_static_nopost_to_patrol_detail', { zone: zName })
      };
    }
    if (tagType !== 1) return { allowed: false, code: "MASTER_TAG_REQUIRED", message: t('eval_err_tap_master_before_sub') };
    return { allowed: true, isRotation: true, nextDutyType: 1, nextZoneId: nfc.zoneId, nextPostId: nfc.postId, rotationLabel: t('eval_rot_start_static_short', { post: getPostName() }) };
  }

  // 3d. Guard STATIS sudah punya pos aktif
  const curPostName = getCurPostName();
  if (tagType === 2) {
    if (isPhysicallyTapped) {
      const zName = getZoneName();
      return {
        allowed: false, needsConfirmation: true, confirmIntent: 1,
        confirmTitle: t('eval_confirm_to_patrol_title', { zone: zName }),
        confirmDetail: t('eval_confirm_static_to_patrol_detail', { curPost: curPostName, zone: zName })
      };
    }
    return { allowed: false, code: "OUT_OF_GUARD_SCOPE", message: t('eval_err_static_tap_patrol_phys', { curPost: curPostName }) };
  }
  if (nfc.postId !== guard.currentPostId || nfc.zoneId !== guard.currentZoneId) {
    if (tagType === 1 && isPhysicallyTapped) {
      const pName = getPostName();
      return {
        allowed: false, needsConfirmation: true, confirmIntent: 1,
        confirmTitle: t('eval_confirm_move_post_title', { post: pName }),
        confirmDetail: t('eval_confirm_move_post_detail', { curPost: curPostName, curZone: getCurZoneName(), post: pName, zone: getZoneName() })
      };
    }
    return { allowed: false, code: "OUT_OF_GUARD_SCOPE", message: t('eval_err_static_other_post', { curPost: curPostName }) };
  }
  return { allowed: true, isRotation: false, nextDutyType: 1, nextZoneId: nfc.zoneId, nextPostId: nfc.postId };
}

function getGuardRequiredNfcs(comp, guard) {
  if (!comp || !guard) return [];
  const dutyType = Number(guard.dutyType || 0);
  if (dutyType === 2) return comp.nfcs.filter(n => Number(n.tagType) === 2 && (!guard.currentZoneId || n.zoneId === guard.currentZoneId));
  if (dutyType === 1 && guard.currentPostId) return comp.nfcs.filter(n => n.postId === guard.currentPostId && n.zoneId === guard.currentZoneId && Number(n.tagType) !== 2);
  return [];
}


let _guardBalProbeInFlight = false;
let _lastGuardGasWarnKey = "";

/** Renders guard's Stealth Wallet SHIDO balance and graduated low-gas / tank alerts in satpam.html. */
function renderGuardOwnBalanceUI(comp, shido, allowToast = false) {
  const balEl = $('lblGuardStealthBalance');
  const alertBox = $('boxGuardGasAlert');
  const alertIcon = $('iconGuardGasAlert');
  const alertTitle = $('lblGuardGasAlertTitle');
  const alertMsg = $('lblGuardGasAlertMsg');
  if (!comp) return;

  if (shido === null || shido === undefined || Number.isNaN(Number(shido))) {
    if (balEl) {
      balEl.className = 'font-mono font-semibold text-slate-400 text-right tabular-nums';
      balEl.innerText = '-';
    }
    if (alertBox) alertBox.classList.add('hidden');
    return;
  }

  const val = Number(shido);
  const health = classifyGuardBalanceHealth(comp, val);
  const tankStatus = classifyCompanyGasTankHealth(comp);
  const capHealth = classifyCompanyGasCapHealth(comp);

  if (balEl) {
    const statusMap = {
      empty: ['text-rose-400 font-bold', t('guard_bal_status_empty')],
      critical: ['text-orange-400 font-bold', t('guard_bal_status_crit')],
      low: ['text-amber-300 font-semibold', t('guard_bal_status_low')],
      ok: ['text-emerald-400 font-semibold', t('guard_bal_status_ok')]
    };
    const [cls, badge] = statusMap[health.level] || statusMap.ok;
    balEl.className = `font-mono ${cls} text-right tabular-nums`;
    balEl.innerText = `${val.toFixed(4)} SHIDO · ${badge}`;
  }

  if (alertBox && alertTitle && alertMsg) {
    let boxCls = '';
    let iconCls = 'fa-solid fa-triangle-exclamation text-sm mt-0.5 shrink-0';
    let titleTxt = '';
    let msgTxt = '';

    if (health.level === 'empty') {
      boxCls = 'p-3 rounded-xl border bg-rose-500/15 border-rose-500/45 text-rose-200 text-xs flex items-start gap-2.5';
      iconCls = 'fa-solid fa-circle-exclamation text-sm mt-0.5 shrink-0 text-rose-400';
      titleTxt = t('guard_gas_alert_empty_title');
      msgTxt = t('guard_gas_alert_empty_msg');
    } else if (health.level === 'critical') {
      boxCls = 'p-3 rounded-xl border bg-orange-500/15 border-orange-500/45 text-orange-200 text-xs flex items-start gap-2.5';
      iconCls = 'fa-solid fa-triangle-exclamation text-sm mt-0.5 shrink-0 text-orange-400';
      titleTxt = t('guard_gas_alert_crit_title', { bal: val.toFixed(4) });
      msgTxt = t('guard_gas_alert_crit_msg', { crit: Number(health.critAt).toFixed(0) });
    } else if (capHealth.status === 'capped') {
      const loc = typeof getAppLocale === 'function' ? getAppLocale() : 'id-ID';
      boxCls = 'p-3 rounded-xl border bg-rose-500/15 border-rose-500/45 text-rose-200 text-xs flex items-start gap-2.5';
      iconCls = 'fa-solid fa-gauge-high text-sm mt-0.5 shrink-0 text-rose-400';
      titleTxt = t('guard_gas_alert_cap_title', { cur: Math.round(capHealth.maxGp).toLocaleString(loc) });
      msgTxt = t('guard_gas_alert_cap_msg', { net: Math.round(capHealth.netGp).toLocaleString(loc) });
    } else if (health.level === 'low') {
      boxCls = 'p-3 rounded-xl border bg-amber-500/15 border-amber-500/40 text-amber-200 text-xs flex items-start gap-2.5';
      iconCls = 'fa-solid fa-triangle-exclamation text-sm mt-0.5 shrink-0 text-amber-300';
      titleTxt = t('guard_gas_alert_low_title', { bal: val.toFixed(4) });
      msgTxt = t('guard_gas_alert_low_msg', { low: Number(health.lowAt).toFixed(0) });
    } else if (tankStatus === 'empty') {
      boxCls = 'p-3 rounded-xl border bg-amber-500/15 border-amber-500/40 text-amber-200 text-xs flex items-start gap-2.5';
      iconCls = 'fa-solid fa-gas-pump text-sm mt-0.5 shrink-0 text-amber-300';
      titleTxt = t('guard_gas_alert_tank_empty_title', { tank: Number(comp.gasTank || 0).toFixed(4) });
      msgTxt = t('guard_gas_alert_tank_empty_msg', { bal: val.toFixed(4) });
    } else if (tankStatus === 'low') {
      boxCls = 'p-3 rounded-xl border bg-amber-500/10 border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5';
      iconCls = 'fa-solid fa-gas-pump text-sm mt-0.5 shrink-0 text-amber-300';
      titleTxt = t('guard_gas_alert_tank_low_title', { tank: Number(comp.gasTank || 0).toFixed(4) });
      msgTxt = t('guard_gas_alert_tank_low_msg');
    }

    if (titleTxt) {
      alertBox.className = boxCls;
      if (alertIcon) alertIcon.className = iconCls;
      alertTitle.innerText = titleTxt;
      alertMsg.innerText = msgTxt;
      if (allowToast && (health.level === 'empty' || health.level === 'critical')) {
        const warnKey = `${comp.id}:${health.level}`;
        if (_lastGuardGasWarnKey !== warnKey) {
          _lastGuardGasWarnKey = warnKey;
          showToast(titleTxt, msgTxt, health.level === 'empty' ? 'error' : 'warning');
        }
      }
    } else {
      alertBox.classList.add('hidden');
      _lastGuardGasWarnKey = "";
    }
  }
}

/** Fetches (with TTL cache) and displays the logged-in guard's Stealth Wallet SHIDO balance. */
async function refreshGuardOwnBalance(comp, guard, force = false) {
  const addr = guard?.stealthAddress;
  if (!comp || !addr || !addr.startsWith('0x') || addr === ethers.ZeroAddress) {
    renderGuardOwnBalanceUI(comp, null, false);
    return;
  }
  const key = addr.toLowerCase();
  const cached = guardBalanceCache.get(key);
  if (cached) {
    renderGuardOwnBalanceUI(comp, cached.shido, false);
    if (!force && (Date.now() - cached.at) < GUARD_BAL_CACHE_TTL_MS) return;
  } else if ($('lblGuardStealthBalance')) {
    $('lblGuardStealthBalance').className = 'font-mono text-slate-400 text-right tabular-nums';
    $('lblGuardStealthBalance').innerText = t('guard_bal_loading');
  }

  if (_guardBalProbeInFlight && !force) return;
  _guardBalProbeInFlight = true;
  try {
    const prov = browserProvider || await ensureWorkingRpcProvider(false);
    const balWei = await withTimeout(prov.getBalance(addr), 5000, "Guard Balance Timeout");
    const shido = Number(ethers.formatEther(balWei));
    guardBalanceCache.set(key, { shido, at: Date.now() });
    if (activeGuardSession?.compId === comp.id) {
      renderGuardOwnBalanceUI(comp, shido, true);
    }
  } catch (_) {
    if (cached && activeGuardSession?.compId === comp.id) {
      renderGuardOwnBalanceUI(comp, cached.shido, false);
    }
  } finally {
    _guardBalProbeInFlight = false;
  }
}

const GUARD_NFC_ROLE_LABEL_KEYS = {
  PATROL_POSKO: 'guard_role_patrol_posko',
  PATROL_POINT: 'guard_role_patrol_point',
  POST_MASTER: 'guard_role_post_master',
  SUB: 'guard_role_post_sub'
};

function collectGuardTodayState(comp, guard, todayKey, myNfcs) {
  const gUserLower = guard.username.toLowerCase();
  const myTodayByNfc = new Map();
  const anyTodayTappedSet = new Set();
  const anyTodayLastByNfc = new Map();
  const myTappedNfcSet = new Set();
  const hist = comp.allHistoryLogs || [];
  let isDesc = true;
  for (let i = 1; i < Math.min(hist.length, 16); i++) {
    if ((hist[i].dateKey || '') > (hist[i - 1].dateKey || '')) { isDesc = false; break; }
  }
  for (const h of hist) {
    if (h.dateKey !== todayKey) {
      if (isDesc && h.dateKey && h.dateKey < todayKey) break;
      continue;
    }
    const nhRaw = normalizeNfcUid(h.nfcHash || '');
    if (!nhRaw) continue;
    const nh = toBytes32(nhRaw);
    const gStr = String(h.guard || '');
    const mUser = gStr.match(/\(([^)]+)\)/);
    const u = (mUser ? mUser[1] : gStr).trim().toLowerCase();
    if (h.status === 'TAPPED') {
      anyTodayTappedSet.add(nh);
      if (!anyTodayLastByNfc.has(nh)) anyTodayLastByNfc.set(nh, h);
    }
    if (u === gUserLower) {
      const st = h.status || 'TAPPED';
      if (st === 'TAPPED') myTappedNfcSet.add(nh);
      let arr = myTodayByNfc.get(nh);
      if (!arr) { arr = []; myTodayByNfc.set(nh, arr); }
      arr.push({ status: st, time: h.time || '-', note: h.note || '-' });
    }
  }
  const nfcKeyByHash = new Map();
  for (const nfc of myNfcs) {
    const nh = toBytes32(normalizeNfcUid(nfc.hash) || nfc.hash);
    nfcKeyByHash.set(nfc, nh);
    const rec = comp.guardDailyRecords[guardDailyKey(guard.username, nfc.hash, todayKey)];
    if (rec) {
      const recSt = rec.status || 'TAPPED';
      const recShort = formatShortTime(rec.time);
      const arr = myTodayByNfc.get(nh) || [];
      if (!arr.some(x => x.status === recSt && formatShortTime(x.time) === recShort)) {
        if (recSt === 'TAPPED') myTappedNfcSet.add(nh);
        arr.push({ status: recSt, time: rec.time || '-', note: rec.note || nfc.defaultTapNote });
        myTodayByNfc.set(nh, arr);
      }
    }
    if (nfc.dailyRecords?.[todayKey]?.status === 'TAPPED') anyTodayTappedSet.add(nh);
  }
  return { myTodayByNfc, anyTodayTappedSet, anyTodayLastByNfc, myTappedNfcSet, nfcKeyByHash };
}

function renderGuardPatrolList({ myNfcs, state, postNameById, renderRoleText, cmpTimeAsc, patrolDailyTarget, reportContainer }) {
  const activeBtnCls = "min-h-[36px] px-2 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold transition";
  const idleBtnCls = "min-h-[36px] px-2 py-1.5 rounded-lg text-slate-300 hover:text-white transition";
  if ($('btnPatrolFilterUncovered')) $('btnPatrolFilterUncovered').className = guardPatrolListFilter === 'UNCOVERED' ? activeBtnCls : idleBtnCls;
  if ($('btnPatrolFilterMine')) $('btnPatrolFilterMine').className = guardPatrolListFilter === 'MINE' ? activeBtnCls : idleBtnCls;
  if ($('btnPatrolFilterAll')) $('btnPatrolFilterAll').className = guardPatrolListFilter === 'ALL' ? activeBtnCls : idleBtnCls;

  const { myTodayByNfc, anyTodayTappedSet, anyTodayLastByNfc, myTappedNfcSet, nfcKeyByHash } = state;
  const patrolPoints = myNfcs.filter(n => !isPoskoTag(n));
  let myUniquePatrolPoints = 0, zoneCoveredTodayCount = 0;
  const searchQ = String($('inputGuardPatrolSearch')?.value || '').trim().toLowerCase();
  const filtered = [];
  for (const nfc of patrolPoints) {
    const nh = nfcKeyByHash.get(nfc);
    const myDone = myTappedNfcSet.has(nh);
    const anyDone = anyTodayTappedSet.has(nh);
    if (myDone) myUniquePatrolPoints++;
    if (anyDone) zoneCoveredTodayCount++;
    if (guardPatrolListFilter === 'UNCOVERED' && anyDone) continue;
    if (guardPatrolListFilter === 'MINE' && !myDone) continue;
    if (searchQ) {
      const pName = (postNameById.get(nfc.postId) || '').toLowerCase();
      if (!nfc.name.toLowerCase().includes(searchQ) && !pName.includes(searchQ) && !nfc.hash.toLowerCase().includes(searchQ)) continue;
    }
    filtered.push(nfc);
  }
  const zoneUncoveredCount = Math.max(0, patrolPoints.length - zoneCoveredTodayCount);
  if ($('lblGuardPatrolCoverageInfo')) {
    const pctZone = patrolPoints.length ? Math.round((zoneCoveredTodayCount / patrolPoints.length) * 100) : 0;
    $('lblGuardPatrolCoverageInfo').innerText = t('guard_patrol_coverage_line', {
      covered: zoneCoveredTodayCount, total: patrolPoints.length, pct: pctZone, remaining: zoneUncoveredCount, mine: myUniquePatrolPoints, target: patrolDailyTarget
    });
  }

  const MAX_RENDER = 60;
  const slice = filtered.slice(0, MAX_RENDER);
  if (patrolPoints.length === 0) {
    reportContainer.innerHTML = `<div class="p-4 text-center text-amber-300 text-xs bg-amber-500/10 border border-amber-500/25 rounded-xl">${escapeHtml(t('guard_patrol_none_in_zone'))}</div>`;
  } else if (slice.length === 0) {
    const emptyMsg = guardPatrolListFilter === 'UNCOVERED'
      ? (searchQ ? t('guard_patrol_empty_uncovered_q', { q: escapeHtml(searchQ) }) : t('guard_patrol_empty_uncovered_all'))
      : (guardPatrolListFilter === 'MINE' ? t('guard_patrol_empty_mine') : t('guard_patrol_empty_q', { q: escapeHtml(searchQ) }));
    reportContainer.innerHTML = `<div class="p-4 text-center text-slate-400 text-xs bg-slate-900/70 border border-slate-800 rounded-xl">${emptyMsg}</div>`;
  } else {
    const cardsHtml = slice.map(nfc => {
      const nh = nfcKeyByHash.get(nfc);
      const pName = postNameById.get(nfc.postId) || "-";
      const myValid = [...(myTodayByNfc.get(nh) || [])].sort(cmpTimeAsc).filter(x => x.status === 'TAPPED');
      if (myValid.length > 0) {
        const timesTxt = myValid.map(x => escapeHtml(formatShortTime(x.time))).join(' · ');
        return `<div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1 text-xs"><div class="flex justify-between items-start gap-2"><div class="min-w-0"><p class="font-bold text-white truncate">${escapeHtml(nfc.name)}</p><p class="text-[11px] text-slate-400 truncate">${escapeHtml(pName)} · ${escapeHtml(renderRoleText(nfc))}</p></div><span class="text-emerald-400 font-mono text-[11px] font-bold shrink-0 tabular-nums">${escapeHtml(t('guard_card_taps_badge', { count: myValid.length }))}</span></div><div class="text-[11px] text-emerald-300/90 font-mono tabular-nums">${escapeHtml(t('guard_card_time_label', { times: '' })).trim()} ${timesTxt}</div></div>`;
      }
      if (anyTodayTappedSet.has(nh)) {
        const other = anyTodayLastByNfc.get(nh);
        const otherGuardLabel = t('guard_patrol_other_guard');
        const otherTxt = other ? `${other.guard || otherGuardLabel} (${formatShortTime(other.time)})` : otherGuardLabel;
        return `<div class="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 flex justify-between items-center gap-2 text-xs"><div class="min-w-0"><p class="font-bold text-slate-100 truncate">${escapeHtml(nfc.name)}</p><p class="text-[11px] text-slate-400 truncate">${escapeHtml(pName)} · ${escapeHtml(t('guard_patrol_tapped_by', { by: otherTxt }))}</p></div><span class="text-sky-300 text-[11px] font-semibold shrink-0">${escapeHtml(t('guard_patrol_badge_covered'))}</span></div>`;
      }
      return `<div class="p-3 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center gap-2 text-xs"><div class="min-w-0"><p class="font-bold text-slate-100 truncate">${escapeHtml(nfc.name)}</p><p class="text-[11px] text-slate-400 truncate">${escapeHtml(pName)} · ${escapeHtml(renderRoleText(nfc))}</p></div><span class="text-amber-300 text-[11px] font-semibold shrink-0">${escapeHtml(t('guard_patrol_badge_untapped'))}</span></div>`;
    }).join('');
    const moreHtml = filtered.length > MAX_RENDER
      ? `<div class="p-2.5 text-center text-[11px] text-slate-400 bg-slate-900/60 border border-slate-800 rounded-xl">${escapeHtml(t('guard_patrol_showing_more', { shown: MAX_RENDER, total: filtered.length }))}</div>`
      : '';
    reportContainer.innerHTML = cardsHtml + moreHtml;
  }
  $('lblGuardTodayProgress').innerText = t('guard_progress_patrol_target', { done: myUniquePatrolPoints, target: patrolDailyTarget });
}

function renderGuardStaticList({ myNfcs, state, postNameById, renderRoleText, cmpTimeAsc, reportContainer }) {
  const { myTodayByNfc, nfcKeyByHash } = state;
  let totalValidTaps = 0, tappedNfcCount = 0;
  reportContainer.innerHTML = myNfcs.length === 0
    ? `<div class="p-4 text-center text-amber-300 text-xs bg-amber-500/10 border border-amber-500/25 rounded-xl">${t('guard_static_empty_html')}</div>`
    : myNfcs.map(nfc => {
        const nh = nfcKeyByHash.get(nfc);
        const pName = postNameById.get(nfc.postId) || "-";
        const logs = [...(myTodayByNfc.get(nh) || [])].sort(cmpTimeAsc);
        const validLogs = [], manualLogs = [];
        for (const x of logs) (x.status === 'TAPPED' ? validLogs : manualLogs).push(x);
        totalValidTaps += validLogs.length;
        if (validLogs.length > 0) tappedNfcCount++;
        if (logs.length === 0) {
          return `<div class="p-3 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center gap-2 text-xs"><div class="min-w-0"><p class="font-bold text-slate-100 truncate">${escapeHtml(nfc.name)}</p><p class="text-[11px] text-slate-400 truncate">${escapeHtml(pName)} · ${escapeHtml(renderRoleText(nfc))}</p></div><span class="text-slate-400 text-[11px] font-mono font-semibold shrink-0 tabular-nums">${escapeHtml(t('guard_card_zero_tap'))}</span></div>`;
        }
        const hasValid = validLogs.length > 0;
        const timesTxt = validLogs.map(x => escapeHtml(formatShortTime(x.time))).join(' · ');
        const manualRowsHtml = manualLogs.length
          ? `<div class="pt-1.5 border-t border-slate-800/70 space-y-1">${manualLogs.map(x => `<div class="text-[11px] text-amber-300/90 leading-snug"><span class="font-mono tabular-nums">${escapeHtml(formatShortTime(x.time))}</span> · ${escapeHtml(t('guard_card_issue_line', { note: x.note }))}</div>`).join('')}</div>`
          : '';
        return `<div class="p-3 rounded-xl ${hasValid ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-amber-500/10 border-amber-500/30'} border space-y-1.5 text-xs"><div class="flex justify-between items-start gap-2"><div class="min-w-0"><p class="font-bold text-white truncate">${escapeHtml(nfc.name)}</p><p class="text-[11px] text-slate-400 truncate">${escapeHtml(pName)} · ${escapeHtml(renderRoleText(nfc))}</p></div><span class="${hasValid ? 'text-emerald-400' : 'text-amber-300'} text-[11px] font-bold font-mono shrink-0 tabular-nums">${escapeHtml(hasValid ? t('guard_card_taps_badge', { count: validLogs.length }) : t('guard_card_issue_badge'))}</span></div>${timesTxt ? `<div class="text-[11px] text-emerald-300/90 font-mono tabular-nums">${escapeHtml(t('guard_card_tap_time_label', { times: '' })).trim()} ${timesTxt}</div>` : ''}${manualRowsHtml}</div>`;
      }).join('');
  $('lblGuardTodayProgress').innerText = myNfcs.length
    ? t('guard_progress_static', { taps: totalValidTaps, done: tappedNfcCount, total: myNfcs.length })
    : t('guard_progress_zero');
}

function refreshGuardView() {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  const guard = findActiveGuard(comp, activeGuardSession);
  if (!comp || !guard) return;
  if (!comp.guardDailyRecords) comp.guardDailyRecords = {};
  comp.tapTargets = normalizeTapTargets(comp.tapTargets);

  const todayKey = getCompanyLocalParts(comp).dateKey;
  const dutyType = Number(guard.dutyType || 0);
  const patrolDailyTarget = comp.tapTargets.patrolDailyTarget;
  const displayName = getCompanyDisplayName(comp);

  if ($('guardPhoneTitle')) $('guardPhoneTitle').innerText = displayName;
  $('lblActiveGuardName').innerText = `${guard.name} (${guard.username})`;
  $('lblActiveGuardComp').innerText = displayName;
  $('lblActiveGuardLocation').innerText = getGuardScopeSummary(comp, guard);
  $('lblActiveGuardShift').innerText = formatShiftLabel(comp, detectCompanyShiftIndex(comp));
  $('lblGuardReportDateBadge').innerText = todayKey;
  applyBujpBrandingUI(comp);
  refreshGuardOwnBalance(comp, guard, false);
  $('lblGuardScopeSubtitle').innerText = dutyType === 2
    ? t('guard_subtitle_patrol_dyn', { target: patrolDailyTarget })
    : (dutyType === 1 && guard.currentPostId
      ? t('guard_subtitle_static_dyn', { post: comp.posts.find(p => p.id === guard.currentPostId)?.name || t('common_post_default') })
      : t('guard_subtitle_unassigned'));
  setGuardTapIntent(activeGuardTapIntent);

  const poskoBox = $('boxGuardPoskoPatrol');
  const poskoTag = dutyType === 2 ? findCompPoskoTag(comp, guard.currentZoneId) : null;
  if (poskoBox) {
    const showPosko = dutyType === 2 && Boolean(poskoTag);
    poskoBox.classList.toggle('hidden', !showPosko);
    if (showPosko && $('lblPoskoTagName')) $('lblPoskoTagName').innerText = poskoTag.name;
  }

  const myNfcs = getGuardRequiredNfcs(comp, guard);
  const state = collectGuardTodayState(comp, guard, todayKey, myNfcs);
  const postNameById = new Map((comp.posts || []).map(p => [p.id, p.name || '-']));
  const renderRoleText = nfc => t(GUARD_NFC_ROLE_LABEL_KEYS[getNfcRole(nfc)] || 'guard_role_post_sub');
  const cmpTimeAsc = (a, b) => (a.time < b.time ? -1 : (a.time > b.time ? 1 : 0));
  const filterBox = $('boxGuardPatrolFilter');
  const reportContainer = $('guardDailyReportContainer');

  if (dutyType === 2) {
    if (filterBox) filterBox.classList.remove('hidden');
    renderGuardPatrolList({ myNfcs, state, postNameById, renderRoleText, cmpTimeAsc, patrolDailyTarget, reportContainer });
  } else {
    if (filterBox) filterBox.classList.add('hidden');
    renderGuardStaticList({ myNfcs, state, postNameById, renderRoleText, cmpTimeAsc, reportContainer });
  }
}

async function verifyGuardPostReportOnChain() {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  const guard = findActiveGuard(comp, activeGuardSession);
  if (!comp || !guard) return;
  if (!comp.guardDailyRecords) comp.guardDailyRecords = {};
  const prov = await ensureWorkingRpcProvider(false);
  const myNfcs = getGuardRequiredNfcs(comp, guard);
  const todayKey = getCompanyLocalParts(comp).dateKey;

  const useV7 = typeof useV7PatrolLane === 'function' && useV7PatrolLane();
  try {
    const readContract = getContract(prov);
    let todayTaps = null;
    if (!useV7) {
      try {
        todayTaps = await withTimeout(readContract.getCompanyTodayTaps(comp.adminWallet), 10000);
      } catch (_) {
        todayTaps = null;
      }
    }
    const hasTodayLogs = Array.isArray(comp.allHistoryLogs) && comp.allHistoryLogs.some(h => h?.dateKey === todayKey);
    if (!useV7 && Array.isArray(todayTaps) && (todayTaps.length > 0 || !hasTodayLogs)) {
      applyTodayTapsV6(comp, todayTaps, todayKey);
    } else {
      const curBlock = timeEngine.lastBlockNumber ?? await prov.getBlockNumber().catch(() => null);
      const fromB = comp.archiveLastBlock > 0
        ? Math.max(0, Number(comp.archiveLastBlock) - 5)
        : (typeof curBlock === "number" ? Math.max(0, curBlock - 1900) : 0);
      const evtOpts = { fromBlock: fromB, customIndexerUrl: getEffectiveIndexerUrl(comp) };
      const [events, rotEvents] = await Promise.all([
        queryPatrolEventsSafe(readContract, readContract.filters.PatrolRecorded(comp.adminWallet), curBlock, evtOpts),
        queryPatrolEventsSafe(readContract, readContract.filters.GuardDutyRotated(comp.adminWallet), curBlock, evtOpts).catch(() => [])
      ]);
      if (events.length > 0) mergeCompanyPatrolEventsIntoState(comp, events, rotEvents, todayKey);
      reconstructTodayTapsFromHistory(comp, todayKey);
    }
    const verified = myNfcs.filter(n => Boolean(n.dailyRecords?.[todayKey])).length;
    scheduleSaveState(); refreshGuardView();
    showToast(t('guard_verify_v6_title'), t('guard_verify_v6_msg', { count: verified }), "info");
  } catch (err) {
    showToast(t('guard_verify_fail_title'), formatContractError(err), "error");
  }
}

function unlockNfcAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!nfcAudioCtx) nfcAudioCtx = new AudioCtx();
    if (nfcAudioCtx.state === 'suspended') nfcAudioCtx.resume().catch(() => {});
    return nfcAudioCtx;
  } catch (_) { return null; }
}
function playNfcSound() {
  try {
    if (navigator.vibrate) navigator.vibrate(120);
    const ctx = unlockNfcAudio();
    if (!ctx) return;
    const beep = () => {
      const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(1046, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.45, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.17);
    };
    if (ctx.state === 'suspended') ctx.resume().then(beep).catch(() => {}); else beep();
  } catch (_) {}
}

async function scanRealWebNFC() {
  unlockNfcAudio();
  if (!('NDEFReader' in window)) return showToast(t('guard_nfc_unsupported_title'), t('guard_nfc_unsupported_msg'), "error");
  if (activeNdefReader) return showToast(t('guard_nfc_already_on_title'), t('guard_nfc_already_on_msg'), "info");
  try {
    const ndef = new NDEFReader();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    await ndef.scan(ctrl ? { signal: ctrl.signal } : undefined);
    activeNdefReader = ndef;
    activeNdefAbortCtrl = ctrl;
    const comp = db.companies[activeGuardSession?.compId];
    const cdLabel = formatDurationLabel(comp?.nfcTapCooldownSec ?? 600);
    showToast(t('guard_nfc_active_title'), t('guard_nfc_active_msg', { cd: cdLabel }), "info");
    ndef.onreading = event => {
      const serial = normalizeNfcUid(event.serialNumber || "");
      if (serial && !inFlightNfcSet.has(serial)) executePhysicalNfcTap(serial);
    };
    ndef.onreadingerror = () => {
      showToast(t('guard_nfc_read_fail_title'), t('guard_nfc_read_fail_msg'), "warning");
    };
  } catch (_) {
    activeNdefReader = null;
    activeNdefAbortCtrl = null;
    showToast(t('guard_nfc_info_title'), t('guard_nfc_info_msg'), "warning");
  }
}

let _guardPatrolInFlight = false;
const _pendingRapidPatrols = [];

async function executeSinglePatrolTxItem(item, stealth) {
  const pItem = buildOfflinePatrolPayloadItem(item.queueItem, 0);
  const txRes = await dispatchPatrolSingleTx(item.comp, pItem, item.summary, stealth);
  if (txRes.txHash) {
    const confirmedUnix = Math.max(Number(item.guard.lastVerifiedTapTime || 0), Number(item.queueItem?.unixTime || 0));
    item.guard.lastVerifiedTapTime = Math.min(confirmedUnix, Math.floor(getTrueActualDate().getTime() / 1000));
    item.comp.allHistoryLogs.unshift(item.historyEntry);
    scheduleSaveState();
    refreshGuardOwnBalance(item.comp, item.guard, true);
    const rotLine = item.isRotation && item.rotationLabel ? t('guard_toast_new_duty_line', { rot: item.rotationLabel }) : "";
    showToast(
      item.isRotation ? t('guard_toast_rot_title', { rot: item.rotationLabel }) : (item.isTapped ? t('guard_toast_tap_ok_title') : t('guard_toast_manual_ok_title')),
      t('guard_toast_patrol_body', { nfc: item.targetNfc.name, date: item.todayKey, time: item.timeStr, shift: item.shiftStr, rotLine, note: item.note, alert: item.antiCheatAlert }),
      item.isTapped ? "success" : "warning", txRes.txHash
    );
    return;
  }
  if (!txRes.isNetworkError) {
    item.rollbackOptimistic();
    return;
  }
  db.offlineQueue.push(item.queueItem);
  saveStateToStorage();
  updateNetworkUI();
  showToast(t('guard_toast_offline_title'), t('guard_toast_offline_msg', { nfc: item.targetNfc.name, time: item.timeStr, alert: item.antiCheatAlert }), "warning");
}

async function flushPendingRapidPatrols() {
  if (_guardPatrolInFlight || !_pendingRapidPatrols.length) return;
  const first = _pendingRapidPatrols[0];
  const maxBatch = typeof getPatrolBatchLimit === 'function' ? getPatrolBatchLimit() : 50;
  const batch = [];
  while (_pendingRapidPatrols.length > 0 && batch.length < maxBatch) {
    if (_pendingRapidPatrols[0].comp.id !== first.comp.id || _pendingRapidPatrols[0].guard.username !== first.guard.username) break;
    batch.push(_pendingRapidPatrols.shift());
  }
  const stealth = getGuardSignerFromSession(activeGuardSession);
  if (!stealth) {
    for (const x of batch) { x.rollbackOptimistic(); x.resolve(); }
    if (_pendingRapidPatrols.length) flushPendingRapidPatrols();
    return;
  }
  _guardPatrolInFlight = true;
  try {
    if (batch.length === 1) {
      await executeSinglePatrolTxItem(batch[0], stealth);
      batch[0].resolve();
      return;
    }
    const comp = first.comp;
    const nowUnix = Math.floor(getTrueActualDate().getTime() / 1000);
    const minTapUnix = Number(first.guard?.lastVerifiedTapTime || 0);
    const safeTimes = buildSafeOfflineTapTimes(batch.map(x => x.queueItem), minTapUnix, nowUnix, Number(comp.maxOfflineAgeSec || 172800));
    const payload = batch.map((x, idx) => buildOfflinePatrolPayloadItem(x.queueItem, safeTimes[idx]));
    const batchRes = await dispatchPatrolBatchTx(
      comp,
      payload,
      `${batch.length}x Tap Patroli (${first.guard.name})`,
      stealth
    );
    if (batchRes.txHash) {
      const lastUsed = safeTimes[safeTimes.length - 1];
      first.guard.lastVerifiedTapTime = lastUsed === 0 ? Math.floor(getTrueActualDate().getTime() / 1000) : Math.max(minTapUnix, lastUsed);
      for (const x of batch) comp.allHistoryLogs.unshift(x.historyEntry);
      scheduleSaveState();
      refreshGuardOwnBalance(comp, first.guard, true);
      showToast(t('guard_toast_tap_ok_title'), t('queue_ok_msg', { count: batch.length }), "success", batchRes.txHash);
      for (const x of batch) x.resolve();
      return;
    }
    if (batchRes.isNetworkError) {
      for (const x of batch) db.offlineQueue.push(x.queueItem);
      saveStateToStorage();
      updateNetworkUI();
      showToast(t('queue_delayed_title'), t('queue_delayed_msg', { count: db.offlineQueue.length }), "warning");
      for (const x of batch) x.resolve();
      return;
    }
    for (const x of batch) {
      await executeSinglePatrolTxItem(x, stealth);
      x.resolve();
    }
  } finally {
    _guardPatrolInFlight = false;
    if (_pendingRapidPatrols.length) flushPendingRapidPatrols();
  }
}

async function sendGuardPatrol({ comp, guard, targetNfc, manualHash, isTapped, note, onChainReason = "", tapIntent = 0, isRotation = false, rotationLabel = "", antiCheatAlert = "", rollbackFn = null }) {
  if (!comp.guardDailyRecords) comp.guardDailyRecords = {};
  const now = getTrueActualDate();
  const { dateKey: todayKey, timeStr } = getCompanyLocalParts(comp, now);
  const shiftStr = detectCompanyShift(comp, now);
  const zName = comp.zones.find(z => z.id === targetNfc.zoneId)?.name || "-";
  const pName = comp.posts.find(p => p.id === targetNfc.postId)?.name || "-";
  const status = isTapped ? "TAPPED" : "UNTAPPED";

  const gKey = guardDailyKey(guard.username, targetNfc.hash, todayKey);
  const prevNfcDaily = targetNfc.dailyRecords[todayKey];
  const prevGuardDaily = comp.guardDailyRecords[gKey];
  const rollbackOptimistic = () => {
    if (prevNfcDaily !== undefined) targetNfc.dailyRecords[todayKey] = prevNfcDaily;
    else delete targetNfc.dailyRecords[todayKey];
    if (prevGuardDaily !== undefined) comp.guardDailyRecords[gKey] = prevGuardDaily;
    else delete comp.guardDailyRecords[gKey];
    if (typeof rollbackFn === 'function') rollbackFn();
    scheduleSaveState(); refreshGuardView();
  };

  const record = { status, guardName: `${guard.name} (${guard.username})`, time: timeStr, dateKey: todayKey, shift: shiftStr, note };
  const historyEntry = {
    dateKey: todayKey, time: timeStr, shift: shiftStr,
    guard: record.guardName, dutyType: Number(guard.dutyType || 0),
    zoneId: targetNfc.zoneId, postId: targetNfc.postId,
    nfcHash: targetNfc.hash, tagType: Number(targetNfc.tagType ?? 1),
    isPosko: isPoskoTag(targetNfc),
    tapIntent: Number(tapIntent || 0),
    isRotation: Boolean(isRotation), rotationLabel: rotationLabel || "",
    location: `${zName} • ${pName} • ${targetNfc.name}`,
    status, note
  };
  const reasonArg = isTapped
    ? (Number(targetNfc.tagType) === 2 ? String(onChainReason || "") : "")
    : note;
  const queueItem = {
    queueId: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    compId: comp.id, guardUser: guard.username,
    nfcHash: targetNfc.hash, manualHash: manualHash || targetNfc.hash,
    isTapped, tapIntent: Number(tapIntent || 0), onChainReason: reasonArg,
    unixTime: Math.floor(now.getTime() / 1000), record, historyEntry
  };

  targetNfc.dailyRecords[todayKey] = record;
  comp.guardDailyRecords[gKey] = record;
  refreshGuardView();

  const isSpotty = db.isOnline && db.offlineQueue.length > 0;
  if (db.isOnline && !isSpotty) {
    const stealth = getGuardSignerFromSession(activeGuardSession);
    if (!stealth) {
      rollbackOptimistic();
      showToast(t('guard_invalid_wallet_title'), t('guard_invalid_wallet_msg'), "error");
      return;
    }
    const summary = isRotation
      ? `${rotationLabel}: ${targetNfc.name} (${guard.name})`
      : (isTapped ? t('guard_tx_sum_tap', { nfc: targetNfc.name, guard: guard.name }) : t('guard_tx_sum_manual', { nfc: targetNfc.name, note }));

    const txItem = {
      comp, guard, targetNfc, summary, queueItem, historyEntry,
      isTapped, isRotation, rotationLabel, todayKey, timeStr, shiftStr, note, antiCheatAlert,
      rollbackOptimistic, resolve: () => {}
    };

    if (_guardPatrolInFlight) {
      return new Promise(resolve => {
        txItem.resolve = resolve;
        _pendingRapidPatrols.push(txItem);
      });
    }

    _guardPatrolInFlight = true;
    try {
      await executeSinglePatrolTxItem(txItem, stealth);
    } finally {
      _guardPatrolInFlight = false;
      if (_pendingRapidPatrols.length) flushPendingRapidPatrols();
    }
    return;
  }

  db.offlineQueue.push(queueItem);
  saveStateToStorage(); updateNetworkUI();
  if (isSpotty) processOfflineQueue();
  else showToast(t('guard_toast_offline_title'), t('guard_toast_offline_msg', { nfc: targetNfc.name, time: timeStr, alert: antiCheatAlert }), "warning");
}

async function executePhysicalNfcTap(scannedSerial, forcedIntent = null) {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  const guard = findActiveGuard(comp, activeGuardSession);
  const normSerial = normalizeNfcUid(scannedSerial);
  if (!comp || !guard || !normSerial || inFlightNfcSet.has(normSerial)) return;
  playNfcSound();

  const manualHash = $('guardManualNfcSelect').value;
  const serialBytes = toBytes32(normSerial);
  const actualNfc = comp.nfcs.find(n => normalizeNfcUid(n.hash) === normSerial || toBytes32(normalizeNfcUid(n.hash)) === serialBytes || toBytes32(n.hash) === serialBytes);
  if (!actualNfc) return showToast(t('guard_nfc_unrecognized_title'), t('guard_nfc_unrecognized_msg', { serial: normSerial }), "error");
  const intentUsed = forcedIntent !== null ? Number(forcedIntent) : Number(activeGuardTapIntent || 0);
  const evalRes = evaluateGuardNfcTap(comp, guard, actualNfc, true, intentUsed);

  if (evalRes.needsConfirmation) {
    const pName = comp.posts.find(p => p.id === actualNfc.postId)?.name || t('common_post_default');
    const zName = comp.zones.find(z => z.id === actualNfc.zoneId)?.name || t('common_zone_default');
    const targetLabel = Number(actualNfc.tagType) === 2 ? t('guard_target_patrol', { zone: zName }) : t('guard_target_static', { post: pName, zone: zName });
    openSmartSwitchModal({ serial: normSerial, nfc: actualNfc, evalRes, targetLabel });
    return;
  }

  if (!evalRes.allowed) {
    return showToast(t('guard_tap_denied_sc_title'), evalRes.message, "error");
  }

  const cdMs = getCompCooldownMs(comp);
  const cdKey = `${comp.id}:${guard.username}:${normalizeNfcUid(actualNfc.hash)}${intentUsed === 3 ? ':RETURN' : ''}`;
  const nowMs = getTrueActualDate().getTime();
  const elapsed = nowMs - Number(db.nfcCooldowns[cdKey] || 0);
  if (cdMs > 0 && db.nfcCooldowns[cdKey] && elapsed >= 0 && elapsed < cdMs) {
    const rem = Math.ceil((cdMs - elapsed) / 1000);
    const h = Math.floor(rem / 3600), m = Math.floor((rem % 3600) / 60), s = rem % 60;
    const remText = h > 0 ? t('guard_rem_hms', { h, m, s }) : t('guard_rem_ms', { m, s });
    return showToast(t('guard_antidouble_title', { cd: formatDurationLabel(comp.nfcTapCooldownSec) }), t('guard_antidouble_msg', { nfc: actualNfc.name, rem: remText }), "warning");
  }

  let antiCheatAlert = "";
  if (manualHash && normalizeNfcUid(manualHash) !== normalizeNfcUid(actualNfc.hash) && intentUsed === 0) {
    const manualName = comp.nfcs.find(n => n.hash === manualHash)?.name || manualHash;
    antiCheatAlert = t('guard_anticheat_alert', { manual: manualName, actual: actualNfc.name });
  }

  const forgotEl = $('chkForgotDepartOnReturn');
  const forgotDepartChecked = intentUsed === 3 && Boolean(forgotEl?.checked);
  const displayPoskoNote = truncateUtf8Bytes(
    forgotDepartChecked
      ? t('guard_posko_forgot_depart_note')
      : (intentUsed === 2 ? t('guard_patrol_depart_note', { name: actualNfc.name }) : (intentUsed === 3 ? t('guard_patrol_return_note', { name: actualNfc.name }) : "")),
    256
  );
  // Hemat gas calldata & event log (<= 31 byte = 1 ABI word): hanya dikirim saat "Lupa tap berangkat" dicentang.
  const onChainPoskoReason = forgotDepartChecked ? "Lupa tap berangkat" : "";
  const finalNote = displayPoskoNote || actualNfc.defaultTapNote;

  const prevGuardState = {
    dutyType: guard.dutyType,
    currentZoneId: guard.currentZoneId,
    currentPostId: guard.currentPostId,
    dutyUpdatedAt: guard.dutyUpdatedAt
  };
  const hadPrevCd = Object.prototype.hasOwnProperty.call(db.nfcCooldowns, cdKey);
  const prevCdVal = db.nfcCooldowns[cdKey];

  if (evalRes.isRotation) {
    guard.dutyType = evalRes.nextDutyType;
    guard.currentZoneId = evalRes.nextZoneId;
    guard.currentPostId = evalRes.nextPostId;
    guard.dutyUpdatedAt = Math.floor(nowMs / 1000);
  } else if (Number(guard.dutyType || 0) === 2) {
    guard.currentZoneId = guard.currentZoneId || actualNfc.zoneId;
    guard.currentPostId = actualNfc.postId;
  }
  if (intentUsed !== 0) setGuardTapIntent(0);
  if (forgotDepartChecked && forgotEl) forgotEl.checked = false;

  inFlightNfcSet.add(normSerial);
  db.nfcCooldowns[cdKey] = nowMs;
  scheduleSaveState();
  try {
    await sendGuardPatrol({
      comp, guard, targetNfc: actualNfc, manualHash, isTapped: true,
      note: finalNote, onChainReason: Number(actualNfc.tagType) === 2 ? onChainPoskoReason : "",
      tapIntent: intentUsed, isRotation: Boolean(evalRes.isRotation), rotationLabel: evalRes.rotationLabel || "", antiCheatAlert,
      rollbackFn: () => {
        guard.dutyType = prevGuardState.dutyType;
        guard.currentZoneId = prevGuardState.currentZoneId;
        guard.currentPostId = prevGuardState.currentPostId;
        guard.dutyUpdatedAt = prevGuardState.dutyUpdatedAt;
        if (hadPrevCd) db.nfcCooldowns[cdKey] = prevCdVal;
        else delete db.nfcCooldowns[cdKey];
      }
    });
  } finally { setTimeout(() => inFlightNfcSet.delete(normSerial), 2000); }
}

async function executeManualPoskoReport() {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  const guard = findActiveGuard(comp, activeGuardSession);
  if (!comp || !guard) return;
  const poskoTag = findCompPoskoTag(comp, guard.currentZoneId);
  if (!poskoTag) return showToast(t('guard_posko_not_found_title'), t('guard_posko_missing_admin_msg'), "warning");
  const reason = ($('txtPoskoManualNote')?.value || "").trim();
  if (!reason) return showToast(t('guard_manual_note_req_title'), t('guard_manual_note_req_msg'), "warning");
  if (utf8ByteLength(reason) > 256) return showToast(t('common_too_long'), t('guard_note_max_bytes'), "warning");
  const evalRes = evaluateGuardNfcTap(comp, guard, poskoTag, false, 3);
  if (!evalRes.allowed) return showToast(t('guard_not_allowed_title'), evalRes.message, "error");
  await sendGuardPatrol({ comp, guard, targetNfc: poskoTag, manualHash: poskoTag.hash, isTapped: false, note: reason, tapIntent: 3 });
}

async function executeUntappedReport() {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  const guard = findActiveGuard(comp, activeGuardSession);
  const manualHash = $('guardManualNfcSelect').value;
  const targetNfc = comp?.nfcs.find(n => n.hash === manualHash);
  const reason = $('txtUntappedReason').value.trim();
  if (!comp || !guard || !targetNfc) return showToast(t('guard_pick_nfc_title'), t('guard_pick_nfc_msg'), "warning");
  const evalRes = evaluateGuardNfcTap(comp, guard, targetNfc, false, 0);
  if (!evalRes.allowed) {
    return showToast(t('guard_report_denied_title'), evalRes.message, "error");
  }
  if (!reason) return showToast(t('guard_reason_req_title'), t('guard_reason_req_msg'), "warning");
  if (utf8ByteLength(reason) > 256) return showToast(t('guard_reason_too_long_title'), t('guard_reason_max_bytes'), "warning");

  $('txtUntappedReason').value = '';
  updateUntappedCharCount();
  toggleGuardAccordion('untappedReport', false);
  await sendGuardPatrol({ comp, guard, targetNfc, manualHash, isTapped: false, note: reason, tapIntent: 0 });
}

