(() => {
  const ADVANCE_AMOUNT = 1000;

  const form = document.getElementById('booking-form');
  const flowContainer = document.getElementById('booking-flow-container');
  const thankYouView = document.getElementById('thank-you-view');
  const dateInput = document.getElementById('booking-date');
  const addonShield = document.getElementById('addon-shield');

  // Summary elements
  const sumSofa = document.getElementById('sum-sofa');
  const sumAddonRow = document.getElementById('sum-addon-row');
  const sumDate = document.getElementById('sum-date');
  const sumSlot = document.getElementById('sum-slot');
  const sumTotal = document.getElementById('sum-total');
  const sumBalance = document.getElementById('sum-balance');

  // Dialog elements
  const payDialog = document.getElementById('payment-dialog');
  const closePayDialogBtn = document.getElementById('close-pay-dialog');
  const cancelPayBtn = document.getElementById('cancel-pay-btn');
  const confirmDemoPayBtn = document.getElementById('confirm-demo-pay-btn');
  const dlgSummaryText = document.getElementById('dlg-summary-text');

  // Thank-you receipt elements
  const tyBookingId = document.getElementById('ty-booking-id');
  const tyName = document.getElementById('ty-name');
  const tyPhone = document.getElementById('ty-phone');
  const tySofa = document.getElementById('ty-sofa');
  const tyDatetime = document.getElementById('ty-datetime');
  const tyAddress = document.getElementById('ty-address');
  const tyTotal = document.getElementById('ty-total');
  const tyBalance = document.getElementById('ty-balance');

  const shareLinkBtn = document.getElementById('share-link-btn');
  const copyReceiptBtn = document.getElementById('copy-receipt-btn');
  const printReceiptBtn = document.getElementById('print-receipt-btn');
  const bookAnotherBtn = document.getElementById('book-another-btn');
  const toastEl = document.getElementById('toast');

  let toastTimer;
  let lastReceiptText = '';

  const showToast = (msg) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  };

  const formatINR = (amount) => `₹${amount.toLocaleString('en-IN')}`;

  // Format local Date to YYYY-MM-DD without UTC drift
  const toLocalDateValue = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatReadableDate = (isoDate) => {
    if (!isoDate) return 'Select a date';
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Initialize date constraints (today onwards) & default to tomorrow
  const initDates = () => {
    const today = new Date();
    dateInput.min = toLocalDateValue(today);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    dateInput.value = toLocalDateValue(tomorrow);
  };

  const getBookingState = () => {
    const sofaRadio = form.querySelector('input[name="sofa_type"]:checked');
    const slotRadio = form.querySelector('input[name="time_slot"]:checked');
    const basePrice = Number(sofaRadio?.dataset.price || 1499);
    const hasShield = addonShield.checked;
    const total = basePrice + (hasShield ? 499 : 0);
    const balance = Math.max(0, total - ADVANCE_AMOUNT);

    return {
      sofaType: sofaRadio?.value || '3-Seater Sofa',
      hasShield,
      date: dateInput.value,
      readableDate: formatReadableDate(dateInput.value),
      timeSlot: slotRadio?.value || '09:00 AM – 12:00 PM',
      total,
      balance,
      name: document.getElementById('client-name').value.trim(),
      phone: document.getElementById('client-phone').value.trim(),
      address: document.getElementById('client-address').value.trim(),
    };
  };

  const updateSummary = () => {
    const state = getBookingState();
    sumSofa.textContent = state.sofaType;
    sumAddonRow.hidden = !state.hasShield;
    sumDate.textContent = state.readableDate;
    sumSlot.textContent = state.timeSlot;
    sumTotal.textContent = formatINR(state.total);
    sumBalance.textContent = formatINR(state.balance);
  };

  // Quick date chip buttons
  document.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const offset = btn.dataset.offset;
      const target = new Date();
      if (offset === 'weekend') {
        const day = target.getDay();
        const daysUntilSat = day === 6 ? 7 : (6 - day);
        target.setDate(target.getDate() + daysUntilSat);
      } else {
        target.setDate(target.getDate() + Number(offset));
      }
      dateInput.value = toLocalDateValue(target);
      dateInput.dispatchEvent(new Event('change', { bubbles: true }));
      updateSummary();
    });
  });

  // Live summary listeners
  form.addEventListener('change', updateSummary);
  dateInput.addEventListener('input', updateSummary);

  // --- Accessible :user-invalid ARIA sync & polite live region ---
  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.classList.add('visually-hidden');
  document.body.append(announcer);

  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute('aria-label')}: `);
    });
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 450);
  };

  const flagged = new WeakSet();
  const announced = new WeakSet();
  const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
  const dirtyState = new WeakMap();

  const syncAria = (el, announce = false) => {
    if (!el.matches?.('input:not([type="radio"], [type="checkbox"]), textarea')) return;
    const invalid = supportsUserInvalid
      ? el.matches(':user-invalid')
      : el.classList.contains('user-invalid-fallback');

    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  form.querySelectorAll('input:not([type="radio"], [type="checkbox"]), textarea').forEach((el) => {
    syncAria(el);
  });

  form.addEventListener(
    'blur',
    (e) => {
      const el = e.target;
      if (!supportsUserInvalid && el.checkValidity) {
        const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
        st.hasBlurred = true;
        dirtyState.set(el, st);
        if (st.hasInteracted) {
          el.classList.toggle('user-invalid-fallback', !el.validity.valid);
        }
      }
      syncAria(el, true);
    },
    true
  );

  form.addEventListener('input', (e) => {
    const el = e.target;
    if (!supportsUserInvalid && el.checkValidity) {
      const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
      st.hasInteracted = true;
      dirtyState.set(el, st);
      if (st.hasBlurred) {
        el.classList.toggle('user-invalid-fallback', !el.validity.valid);
      }
    }
    if (el.hasAttribute('aria-invalid')) syncAria(el);
  });

  form.addEventListener(
    'invalid',
    (e) => {
      const el = e.target;
      if (!supportsUserInvalid) {
        dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
        el.classList.add('user-invalid-fallback');
      }
      announced.add(el);
      syncAria(el);
    },
    true
  );

  // --- Form Submission -> Open Demo Payment Modal ---
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(':invalid');
      if (firstInvalid) {
        firstInvalid.focus();
      }
      return;
    }

    const state = getBookingState();
    dlgSummaryText.textContent = `${state.sofaType} • ${state.readableDate}`;
    payDialog.showModal();
  });

  // Light-dismiss fallback for browsers without <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    payDialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, payDialog);
    });
    payDialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, payDialog)) payDialog.close();
    });
  }

  closePayDialogBtn.addEventListener('click', () => payDialog.close());
  cancelPayBtn.addEventListener('click', () => payDialog.close());

  // --- Demo Payment Confirmation -> Thank You View ---
  confirmDemoPayBtn.addEventListener('click', () => {
    const btnLabel = confirmDemoPayBtn.querySelector('.btn-label');
    confirmDemoPayBtn.disabled = true;
    btnLabel.textContent = 'Processing Demo Payment...';

    setTimeout(() => {
      confirmDemoPayBtn.disabled = false;
      btnLabel.textContent = 'Confirm & Pay ₹1,000';
      payDialog.close();
      renderThankYou(getBookingState());
    }, 900);
  });

  const renderThankYou = (state) => {
    const bookingId = `PT-${Math.floor(10000 + Math.random() * 90000)}`;
    const payMethod =
      payDialog.querySelector('input[name="demo_pay_method"]:checked')?.value || 'UPI';

    tyBookingId.textContent = bookingId;
    tyName.textContent = state.name;
    tyPhone.textContent = state.phone;
    tySofa.textContent = state.hasShield
      ? `${state.sofaType} + Stain Shield`
      : state.sofaType;
    tyDatetime.textContent = `${state.readableDate} (${state.timeSlot})`;
    tyAddress.textContent = state.address;
    tyTotal.textContent = formatINR(state.total);
    tyBalance.textContent = `${formatINR(state.balance)} (pay after service)`;

    lastReceiptText = [
      `PureTouch Sofa Care — Booking Confirmed`,
      `Booking ID: ${bookingId}`,
      `Client: ${state.name} (${state.phone})`,
      `Service: ${tySofa.textContent}`,
      `Date & Slot: ${tyDatetime.textContent}`,
      `Address: ${state.address}`,
      `Advance Paid (Demo via ${payMethod}): ₹1,000`,
      `Balance Due After Cleaning: ${formatINR(state.balance)}`,
    ].join('\n');

    flowContainer.hidden = true;
    thankYouView.hidden = false;
    thankYouView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    thankYouView.focus({ preventScroll: true });
  };

  // Share Client Link button
  shareLinkBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Booking link copied! Ready to share with your client.');
    } catch {
      showToast('Copy the URL from your browser address bar to share.');
    }
  });

  // Thank You actions
  copyReceiptBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(lastReceiptText);
      showToast('Booking summary copied to clipboard!');
    } catch {
      showToast('Could not copy automatically. Use Print / Save Receipt.');
    }
  });

  printReceiptBtn.addEventListener('click', () => {
    window.print();
  });

  bookAnotherBtn.addEventListener('click', () => {
    form.reset();
    initDates();
    updateSummary();
    thankYouView.hidden = true;
    flowContainer.hidden = false;
    document.getElementById('booking-section').scrollIntoView({ behavior: 'smooth' });
  });

  // Boot
  initDates();
  updateSummary();
})();
