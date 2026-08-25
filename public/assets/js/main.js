/* Tranquility Sleep Specialists — interaction layer
   mobile nav · nav dropdown disclosure · bio modals (native <dialog>) ·
   back-to-top · contact form (no backend) */

(function () {
  'use strict';

  /* ---- mobile navigation ------------------------------------------------ */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---- nav dropdown disclosure ------------------------------------------
     "Sleep Disorders" and any other parent item: a <button class="nav__disclosure">
     toggles aria-expanded plus .is-open on the parent li. CSS keeps the
     :hover/:focus-within reveal for pointer users; this only owns the
     click/Enter/Space path and keeping aria-expanded truthful. */
  document.querySelectorAll('.nav__disclosure').forEach(function (btn) {
    var item = btn.closest('.nav__item--has-children');
    if (!item) { return; }

    btn.addEventListener('click', function (event) {
      event.preventDefault();
      var isOpen = item.classList.contains('is-open');
      item.classList.toggle('is-open', !isOpen);
      btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
    });
  });

  document.addEventListener('click', function (event) {
    document.querySelectorAll('.nav__item--has-children.is-open').forEach(function (item) {
      if (item.contains(event.target)) { return; }
      item.classList.remove('is-open');
      var btn = item.querySelector('.nav__disclosure');
      if (btn) { btn.setAttribute('aria-expanded', 'false'); }
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') { return; }
    document.querySelectorAll('.nav__item--has-children.is-open').forEach(function (item) {
      item.classList.remove('is-open');
      var btn = item.querySelector('.nav__disclosure');
      if (btn) {
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
  });

  /* ---- bio modals (native <dialog>) --------------------------------------
     showModal()/close() give us the focus trap, the inert background,
     Escape-to-close, and focus restoration to the invoker for free. */
  document.querySelectorAll('[data-modal-open]').forEach(function (trigger) {
    trigger.addEventListener('click', function (event) {
      event.preventDefault();
      var modal = document.getElementById(trigger.getAttribute('data-modal-open'));
      if (!modal || typeof modal.showModal !== 'function') { return; }
      modal._invoker = trigger;
      modal.showModal();
    });
  });

  document.querySelectorAll('.modal').forEach(function (modal) {
    var closeBtn = modal.querySelector('.modal__close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () { modal.close(); });
    }

    /* Click on the dialog element itself (the backdrop area) closes it;
       clicks on its content stop at a descendant target. */
    modal.addEventListener('click', function (event) {
      if (event.target === modal) { modal.close(); }
    });

    /* Belt-and-suspenders: restore focus to the invoker if the browser
       didn't already do it natively. */
    modal.addEventListener('close', function () {
      var invoker = modal._invoker;
      if (invoker && document.contains(invoker) && document.activeElement !== invoker) {
        invoker.focus();
      }
    });
  });

  /* ---- back to top ------------------------------------------------------- */
  var toTop = document.querySelector('.to-top');

  if (toTop) {
    window.addEventListener('scroll', function () {
      toTop.classList.toggle('is-visible', window.scrollY > 400);
    }, { passive: true });

    toTop.addEventListener('click', function () {
      var reduceMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---- contact form ------------------------------------------------------
     The original site posts to a Ninja Forms endpoint. Here the form posts to
     POST /api/contact in worker.js, which emails the practice. We validate
     in-page first with the Constraint Validation API, so the visitor gets
     per-field messages rather than the transient native bubble, then submit
     with fetch and report what the Worker says. The Worker re-validates. */
  var form = document.getElementById('contact-form');

  if (form) {
    var fieldLabel = function (control) {
      var label = control.id ? document.querySelector('label[for="' + control.id + '"]') : null;
      if (label && label.textContent) {
        return label.textContent.replace(/\s+/g, ' ').trim().replace(/[\s*:]+$/, '');
      }
      return control.getAttribute('aria-label') || control.name || 'This field';
    };

    var fieldErrorMessage = function (control) {
      var v = control.validity;
      var label = fieldLabel(control);
      if (v.valueMissing) { return label + ' is required.'; }
      if (v.typeMismatch) {
        if (control.type === 'email') { return 'Enter a valid email address, like name@example.com.'; }
        if (control.type === 'url') { return 'Enter a valid URL, like https://example.com.'; }
        return label + ' is not valid.';
      }
      if (v.tooShort) { return label + ' must be at least ' + control.minLength + ' characters.'; }
      if (v.tooLong) { return label + ' must be ' + control.maxLength + ' characters or fewer.'; }
      if (v.patternMismatch) {
        return control.title ? (label + ' ' + control.title) : (label + ' is not in the expected format.');
      }
      if (v.rangeUnderflow) { return label + ' must be ' + control.min + ' or more.'; }
      if (v.rangeOverflow) { return label + ' must be ' + control.max + ' or less.'; }
      if (v.stepMismatch) { return label + ' is not a valid value.'; }
      if (v.badInput) { return label + ' could not be understood.'; }
      return control.validationMessage || (label + ' is invalid.');
    };

    var addDescribedBy = function (control, id) {
      var tokens = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (t) { return t; });
      if (tokens.indexOf(id) === -1) {
        tokens.push(id);
        control.setAttribute('aria-describedby', tokens.join(' '));
      }
    };

    var removeDescribedBy = function (control, id) {
      var tokens = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (t) { return t; });
      var next = tokens.filter(function (t) { return t !== id; });
      if (next.length) {
        control.setAttribute('aria-describedby', next.join(' '));
      } else {
        control.removeAttribute('aria-describedby');
      }
    };

    var setFieldInvalid = function (control) {
      var errorEl = control.id ? document.getElementById(control.id + '-error') : null;
      control.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = fieldErrorMessage(control);
        errorEl.hidden = false;
        addDescribedBy(control, errorEl.id);
      }
    };

    var clearFieldInvalid = function (control) {
      control.removeAttribute('aria-invalid');
      var errorEl = control.id ? document.getElementById(control.id + '-error') : null;
      if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = '';
        removeDescribedBy(control, errorEl.id);
      }
    };

    var validateField = function (control) {
      if (control.validity.valid) {
        clearFieldInvalid(control);
        return true;
      }
      setFieldInvalid(control);
      return false;
    };

    Array.prototype.forEach.call(form.elements, function (control) {
      if (!control.willValidate) { return; }
      control.addEventListener('input', function () {
        if (control.validity.valid) { clearFieldInvalid(control); }
      });
      control.addEventListener('blur', function () {
        if (control.validity.valid) { clearFieldInvalid(control); }
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var firstInvalid = null;
      Array.prototype.forEach.call(form.elements, function (control) {
        if (!control.willValidate) { return; }
        if (!validateField(control) && !firstInvalid) {
          firstInvalid = control;
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      var note = document.getElementById('form-status');
      var button = form.querySelector('button[type="submit"]');
      var say = function (message) {
        if (note) {
          note.textContent = message;
          note.hidden = false;
        }
      };

      if (button) { button.disabled = true; }
      say('Sending…');

      fetch('/api/contact', { method: 'POST', body: new FormData(form) })
        .then(function (response) {
          return response.json().catch(function () { return {}; });
        })
        .then(function (result) {
          if (!result || !result.ok) { throw new Error(result && result.error); }
          form.reset();
          say('Thanks — your message is on its way. We will be in touch soon.');
        })
        .catch(function (error) {
          say((error.message || 'The message could not be sent.') +
            ' Please call 865-859-7800 (North) or 865-218-7463 (West) to reach the office.');
        })
        .then(function () {
          if (button) { button.disabled = false; }
        });
    });
  }
})();
