# Academy #606 integration

Source: the owner's `netops-courses-prototypes (2).zip`, SHA-256
`e8e48940d8972f081027dcbeacf7da6f5a2a8221cdf07a90fdd2c5b419dfeef0`.
Base: `7810015` (staging). No migration, production, lesson, quiz-bank or progress changes.

Imported ConceptAcademy and academyTopologyData. Retained the existing isolated iframe,
Academy default, responsive showcase toolbar and other concepts. Added explicit demo
qualification/percentage notices; removed factual 100% curriculum coverage claims.
Fixed a confirmed archive zoom defect: oversized SVGs were centered beyond the
left scroll boundary; manual zoom now uses start alignment and nonshrinking SVGs.

## Checks

- TypeScript and Vite build PASS (existing chunk-size warning).
- Core quiz logic, review navigation and all Fast PR gate regression scripts PASS.
- Topology: 18 unique directions (16 main + SEC-X/OPS-X), 9 roles, valid edges and
  prerequisites, role references and capped illustrative readiness; IP mastery transitions PASS.
- Real Chromium: 390, 768, 1440, 1920 in both themes. Mobile route/career tabs,
  role selection, desktop three independent layouts, SVG contents inside viewBox,
  fit/zoom with both edges reachable, inspector, fullscreen overlay/Esc PASS.
- Three concepts × four screens × two profiles × two themes; interactive exam,
  resource bridge, image loading, served ZIP SHA, outer theme and progress isolation PASS.
- Toolbar 320–2560 px: both themes, controls do not overlap, no page overflow PASS.
- Downloadable ZIP rebuilt from final integrated sources; exact file parity asserted
  by `python scripts/package-courses-prototypes.py`.

Screenshots captured with `NETOPS_SCREENSHOT_DIR` using academy-expanded.browser.mjs.
Fullscreen is the supplied prototype's iframe viewport overlay, exited with Esc.
Role figures are illustrative model weights, not audited curriculum coverage or qualifications.
Independent acceptance is performed separately from implementation before staging merge.
