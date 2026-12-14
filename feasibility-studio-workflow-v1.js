/* TERRAVEX Engineering & Architecture Feasibility Studio
 * Workflow Layout v1.0.1
 * Presentation/navigation only. Original feature nodes stay in their original
 * DOM parents; original IDs, controls, listeners, values and engine files remain intact.
 */
(function (window, document) {
  'use strict';
  if (!window || !document) return;

  const ROOT_ID = 'page-engineering';
  const WORKBENCH_CLASS = 'tvx-fs-workbench';
  const MAIN_CLASS = 'tvx-fs-main';

  // Global display order across the Civil and Mansion feature groups.
  // 02A/02B/02C are architecture-development steps; 02D is construction coordination.
  const MANSION_ORDER = {
    '00': 46,
    '01': 27,
    '02': 33,
    '02A': 34,
    '02B': 35,
    '02C': 36,
    '03': 37,
    '04': 38,
    '05': 39,
    '06': 40,
    '09': 52,
    '07': 61,
    '08': 62,
    '02D': 81,
    '10': 82
  };
  const CIVIL_ORDER = {
    '00': 31,
    '01': 25,
    '02': 51,
    '03': 71,
    '04': 26,
    '05': 72,
    '06': 73,
    '07': 63,
    '08': 74
  };

  const STAGES = [
    { n: '00', title: 'Project Initialization', sub: 'Project type, plot and core inputs', order: 4 },
    { n: '01', title: 'Design Intake & Catalogue', sub: 'Building category and design selection', order: 10 },
    { n: '02', title: 'Site Intelligence', sub: 'Location, survey, soil and site constraints', order: 20 },
    { n: '03', title: 'Architecture & Space Planning', sub: 'Building form, floors, rooms and services', order: 30 },
    { n: '04', title: '2D / 3D Geometry Review', sub: 'Live model, floor plan and geometry validation', order: 45 },
    { n: '05', title: 'Feasibility & Engineering Analysis', sub: 'Design basis, loads and structural review', order: 50 },
    { n: '06', title: 'Foundation & Reinforcement', sub: 'Foundation concepts, member detailing and BBS', order: 60 },
    { n: '07', title: 'Quantity & Material Development', sub: 'Take-off, concrete, masonry and reports', order: 70 },
    { n: '08', title: 'Construction Preparation', sub: 'Detail coordination and documentation readiness', order: 80 },
    { n: '09', title: 'Final Review & Delivery', sub: 'Review, engineering report and exports', order: 90 }
  ];

  const NAV_STAGES = STAGES.map((stage) => ({
    n: stage.n,
    title: stage.title,
    sub: stage.sub,
    target: () => document.getElementById('tvxFsStageHeading' + stage.n)
  }));

  function directChildByClass(root, className) {
    if (!root) return null;
    return Array.from(root.children).find((el) => el.classList.contains(className)) || null;
  }

  function findByHeading(root, pattern) {
    if (!root) return null;
    const headings = root.querySelectorAll('h3,h4');
    for (const heading of headings) {
      if (pattern.test((heading.textContent || '').trim())) {
        return heading.closest('article,section,.card') || heading;
      }
    }
    return null;
  }

  function setOrder(element, order, key) {
    if (!element) return;
    element.style.order = String(order);
    if (key) element.dataset.tvxfSequence = key;
  }

  function addStageHeadings(main) {
    STAGES.forEach((stage) => {
      const id = 'tvxFsStageHeading' + stage.n;
      if (document.getElementById(id)) return;
      const heading = document.createElement('section');
      heading.id = id;
      heading.className = 'tvx-fs-stage-heading';
      heading.dataset.tvxfStageHeading = stage.n;
      heading.setAttribute('role', 'region');
      heading.setAttribute('aria-label', 'Stage ' + stage.n + ': ' + stage.title);
      heading.innerHTML = '<div class="tvx-fs-stage-heading-no">STAGE ' + stage.n + '</div>' +
        '<div class="tvx-fs-stage-heading-copy"><h3>' + stage.title + '</h3><p>' + stage.sub + '</p></div>';
      if (stage.n === '04') {
        const monitor = document.getElementById('tvxEngineeringLiveOutputCentre');
        if (monitor) {
          const action = document.createElement('button');
          action.type = 'button';
          action.className = 'tvx-fs-monitor-shortcut';
          action.textContent = 'Open persistent 2D / 3D monitor ↑';
          action.addEventListener('click', () => monitor.scrollIntoView({ behavior: 'auto', block: 'start' }));
          heading.appendChild(action);
        }
      }
      setOrder(heading, stage.order, 'STAGE-' + stage.n);
      main.appendChild(heading);
    });
  }

  function sequenceMansionCards(root) {
    if (!root) return;
    Array.from(root.children).forEach((element) => {
      if (element.classList.contains('tvx-mansion-head')) {
        setOrder(element, 23, 'MANSION-HEAD');
      } else if (element.classList.contains('tvx-mansion-warning')) {
        setOrder(element, 24, 'MANSION-WARNING');
      } else if (element.classList.contains('tvx-mansion-footer')) {
        setOrder(element, 83, 'MANSION-FOOTER');
      } else if (element.matches('article.tvx-mansion-card')) {
        const heading = element.querySelector('.tvx-mansion-subhead h4');
        const match = heading && (heading.textContent || '').trim().match(/^(\d{2}[A-Z]?)\s*\//i);
        if (match) {
          const key = match[1].toUpperCase();
          const order = Object.prototype.hasOwnProperty.call(MANSION_ORDER, key)
            ? MANSION_ORDER[key]
            : 54;
          setOrder(element, order, key);
        } else {
          // Unnumbered original or extension cards remain visible in the review lane.
          setOrder(element, 84, 'MANSION-EXTENSION');
        }
      } else {
        // Non-article companion panels inserted by existing modules are retained.
        setOrder(element, 55, 'MANSION-COMPANION');
      }
    });
  }

  function sequenceCivilCards(root) {
    if (!root) return;
    Array.from(root.children).forEach((element) => {
      if (element.classList.contains('tvx-eng-depth-head')) setOrder(element, 21, 'CIVIL-HEAD');
      else if (element.classList.contains('tvx-eng-warning')) setOrder(element, 22, 'CIVIL-WARNING');
      else if (element.classList.contains('tvx-eng-foot')) setOrder(element, 75, 'CIVIL-FOOT');
      else if (!element.classList.contains('tvx-eng-grid')) setOrder(element, 76, 'CIVIL-EXTENSION');
    });

    const grid = root.querySelector('.tvx-eng-grid');
    if (!grid) return;
    Array.from(grid.children).forEach((element) => {
      if (!element.matches('.tvx-eng-card')) {
        setOrder(element, 76, 'CIVIL-COMPANION');
        return;
      }
      const heading = element.querySelector('.tvx-eng-subhead h4');
      const match = heading && (heading.textContent || '').trim().match(/^(\d{2})\s*\//);
      if (!match) {
        setOrder(element, 76, 'CIVIL-EXTENSION');
        return;
      }
      const key = match[1];
      const order = Object.prototype.hasOwnProperty.call(CIVIL_ORDER, key)
        ? CIVIL_ORDER[key]
        : 76;
      setOrder(element, order, key);
    });
  }

  function makeWorkbench(page, pageHead) {
    const existing = page.querySelector('.' + WORKBENCH_CLASS);
    if (existing) return existing;

    const workbench = document.createElement('div');
    workbench.className = WORKBENCH_CLASS;
    workbench.setAttribute('data-tvxf-layout-version', '1.0.1');

    const rail = document.createElement('aside');
    rail.className = 'tvx-fs-rail';
    rail.setAttribute('aria-label', 'Feasibility Studio workflow navigation');
    rail.innerHTML = [
      '<div class="tvx-fs-rail-head">',
      '  <div class="tvx-fs-eyebrow">TERRAVEX / ENGINEERING STUDIO</div>',
      '  <h3 class="tvx-fs-rail-title">Workflow Navigator</h3>',
      '  <p class="tvx-fs-rail-note">Recommended process order. Every original subpanel remains available without workflow locks.</p>',
      '</div>',
      '<nav class="tvx-fs-stage-list" aria-label="Engineering workflow stages">',
      NAV_STAGES.map((stage) => '<button class="tvx-fs-stage" type="button" data-tvxf-stage="' + stage.n + '" aria-current="false"><span class="tvx-fs-stage-no">' + stage.n + '</span><span class="tvx-fs-stage-copy"><b>' + stage.title + '</b><small>' + stage.sub + '</small></span></button>').join(''),
      '</nav>',
      '<div class="tvx-fs-rail-foot"><b>NON-DESTRUCTIVE WORKFLOW</b>Navigation shortcuts do not lock, hide or disable any original feature. Return to earlier design steps whenever revisions require it.</div>'
    ].join('');

    const main = document.createElement('div');
    main.className = MAIN_CLASS;
    main.setAttribute('data-tvxf-content', 'preserved-original-panels');
    workbench.appendChild(rail);
    workbench.appendChild(main);

    // Move only the original top-level page nodes as whole nodes. The nested
    // Civil/Mansion nodes and their parent relationships are never reparented.
    const originalNodes = Array.from(page.children).filter((node) => node !== pageHead);
    const reference = pageHead.nextSibling;
    if (reference) page.insertBefore(workbench, reference);
    else page.appendChild(workbench);
    originalNodes.forEach((node) => main.appendChild(node));

    return workbench;
  }

  function applyTopLevelOrder(main) {
    const directRules = [
      ['.eng-safety-banner', 0],
      ['.eng-status-strip', 1],
      ['#tvxSolverMini', 2],
      ['#tvxUniversalEngineeringCoreV125', 6],
      ['.eng-layout', 5],
      ['.eng-catalog-fullwidth-card', 11],
      ['#tvxStudioAutoReview', 91],
      ['#tvxEngineeringIntelligenceCoreV112', 92],
      ['#engReportMonitor', 93],
      ['#tvxEngineeringOutputCommandCenter', 94],
      ['.eng-export-card', 95],
      ['.eng-reference-strip', 96]
    ];
    directRules.forEach(([selector, order]) => {
      const element = Array.from(main.children).find((node) => node.matches && node.matches(selector));
      if (element) setOrder(element, order);
    });

    // Display-only flattening allows existing cards from the two original
    // containers to be sequenced together. Their DOM ancestry is unchanged.
    const civil = document.getElementById('tvxEngDepth');
    const mansion = document.getElementById('tvxMansionStudio');
    if (civil) civil.setAttribute('role', 'region');
    if (mansion) mansion.setAttribute('role', 'region');

    Array.from(main.children).forEach((element) => {
      if (element.matches('.tvx-fs-stage-heading')) return;
      if (element.matches('#tvxEngDepth,#tvxMansionStudio')) return;
      if (!element.style.order) element.classList.add('tvx-fs-original-unknown');
    });
  }

  function sequenceDynamicTopLevel(main) {
    if (!main) return;
    Array.from(main.children).forEach((element) => {
      if (element.matches('.tvx-fs-stage-heading,.tvx-fs-original-unknown')) return;
      if (element.id === 'tvxUniversalEngineeringCoreV125') {
        setOrder(element, 6, 'UNIVERSAL-ENGINEERING-CORE');
      } else if (element.id === 'tvxEngineeringIntelligenceCoreV112') {
        setOrder(element, 92, 'ENGINEERING-INTELLIGENCE-CORE');
      } else if (!element.style.order && !element.matches('.eng-safety-banner,.eng-status-strip,#tvxSolverMini,.eng-layout,.eng-catalog-fullwidth-card,#tvxStudioAutoReview,#engReportMonitor,#tvxEngineeringOutputCommandCenter,.eng-export-card,.eng-reference-strip')) {
        setOrder(element, 96, 'DYNAMIC-ORIGINAL-PANEL');
        element.classList.add('tvx-fs-original-unknown');
      }
    });
  }

  function buildTargetList() {
    return NAV_STAGES.map((stage) => ({ stage, target: stage.target() }))
      .filter((item) => item.target && item.target.isConnected);
  }

  function activateButton(rail, stageNumber) {
    rail.querySelectorAll('[data-tvxf-stage]').forEach((button) => {
      const active = button.dataset.tvxfStage === stageNumber;
      button.setAttribute('aria-current', active ? 'step' : 'false');
      button.classList.toggle('is-active', active);
    });
  }

  function bindNavigation(workbench) {
    const rail = workbench.querySelector('.tvx-fs-rail');
    const buttons = rail && rail.querySelectorAll('[data-tvxf-stage]');
    if (!rail || !buttons || rail.dataset.tvxfBound === 'true') return;
    rail.dataset.tvxfBound = 'true';

    const refreshTargets = () => {
      const targetMap = new Map(buildTargetList().map((item) => [item.stage.n, item.target]));
      buttons.forEach((button) => {
        const target = targetMap.get(button.dataset.tvxfStage);
        button.disabled = !target;
        button.setAttribute('aria-disabled', target ? 'false' : 'true');
      });
      return targetMap;
    };
    let targetMap = refreshTargets();

    rail.addEventListener('click', (event) => {
      const button = event.target.closest('[data-tvxf-stage]');
      if (!button || !rail.contains(button) || button.disabled) return;
      const stageNumber = button.dataset.tvxfStage;
      targetMap = refreshTargets();
      const target = targetMap.get(stageNumber);
      if (!target) return;
      activateButton(rail, stageNumber);
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (!visible.length) return;
        visible.sort((a, b) =>
          Math.abs(a.boundingClientRect.top - 110) - Math.abs(b.boundingClientRect.top - 110)
        );
        const current = visible[0].target.dataset.tvxfStageTarget;
        if (current) activateButton(rail, current);
      }, { root: null, rootMargin: '-5% 0px -40% 0px', threshold: [0, 0.1, 0.25, 0.5] });

      targetMap.forEach((target, stageNumber) => {
        target.dataset.tvxfStageTarget = stageNumber;
        target.setAttribute('data-tvxf-target', 'true');
        observer.observe(target);
      });
    }

    const first = targetMap.keys().next();
    if (!first.done) activateButton(rail, first.value);
    workbench.dataset.tvxfNavigationReady = 'true';
  }

  function mount() {
    const page = document.getElementById(ROOT_ID);
    if (!page || page.dataset.tvxfMounted === 'true') return;
    const pageHead = page.querySelector(':scope > .page-head');
    if (!pageHead) return;

    const workbench = makeWorkbench(page, pageHead);
    const main = workbench.querySelector('.' + MAIN_CLASS);
    if (!main) return;

    addStageHeadings(main);
    applyTopLevelOrder(main);
    sequenceDynamicTopLevel(main);
    sequenceMansionCards(document.getElementById('tvxMansionStudio'));
    sequenceCivilCards(document.getElementById('tvxEngDepth'));
    bindNavigation(workbench);

    if ('MutationObserver' in window) {
      const mainObserver = new MutationObserver(() => sequenceDynamicTopLevel(main));
      mainObserver.observe(main, { childList: true });
      const mansion = document.getElementById('tvxMansionStudio');
      const civil = document.getElementById('tvxEngDepth');
      if (mansion) {
        const mansionObserver = new MutationObserver(() => sequenceMansionCards(mansion));
        mansionObserver.observe(mansion, { childList: true });
      }
      if (civil) {
        const civilObserver = new MutationObserver(() => sequenceCivilCards(civil));
        civilObserver.observe(civil, { childList: true, subtree: true });
      }
    }

    page.dataset.tvxfMounted = 'true';
    page.dataset.tvxfFeaturePreservationMode = 'layout-only';
    workbench.dataset.tvxfOriginalNodeCount = String(main.children.length);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})(window, document);
