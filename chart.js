/* Interactive high-DPI Canvas WPM & Accuracy timeline chart */

window.KeyflowChart = (() => {
  let lastData = null;

  function getThemeColors() {
    const styles = getComputedStyle(document.documentElement);
    return {
      accent: styles.getPropertyValue("--accent").trim() || "#f5b841",
      rawLine: styles.getPropertyValue("--raw-line").trim() || "#818ba0",
      error: styles.getPropertyValue("--error").trim() || "#f87171",
      muted: styles.getPropertyValue("--muted").trim() || "#7f889c",
      border: styles.getPropertyValue("--border").trim() || "#2a303c",
      surface: styles.getPropertyValue("--surface").trim() || "#171a21",
      text: styles.getPropertyValue("--text").trim() || "#eef1f6"
    };
  }

  function withAlpha(color, alpha) {
    if (color.startsWith("#")) {
      let hex = color.slice(1);
      if (hex.length === 3) {
        hex = hex.split("").map((c) => c + c).join("");
      }
      if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
    }
    const rgbMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (rgbMatch) {
      return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`;
    }
    return color;
  }

  function render(canvas, tooltipEl, timeline) {
    lastData = timeline;
    if (!canvas) return;

    const parent = canvas.parentElement;
    const width = Math.max(280, parent.clientWidth);
    const height = 198;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    const colors = getThemeColors();
    const pad = { top: 16, right: 16, bottom: 26, left: 38 };
    const plotW = Math.max(100, width - pad.left - pad.right);
    const plotH = Math.max(60, height - pad.top - pad.bottom);

    const points =
      timeline && timeline.length ? timeline : [{ sec: 1, wpm: 0, raw: 0, errors: 0 }];

    const maxVal = Math.max(40, ...points.map((p) => Math.max(p.wpm, p.raw)));
    const yMax = Math.ceil(maxVal / 20) * 20;

    const xForIndex = (idx) => {
      if (points.length === 1) return pad.left + plotW / 2;
      return pad.left + (idx / (points.length - 1)) * plotW;
    };

    const yForVal = (val) => {
      return pad.top + plotH - (Math.min(Math.max(0, val), yMax) / yMax) * plotH;
    };

    const avgWpm =
      points.reduce((sum, p) => sum + p.wpm, 0) / Math.max(1, points.length);

    function drawBase(activeIdx = -1) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Horizontal grid lines
      const steps = 4;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";

      for (let i = 0; i <= steps; i++) {
        const val = Math.round((yMax / steps) * i);
        const y = pad.top + plotH - (plotH * i) / steps;

        ctx.strokeStyle = withAlpha(colors.border, 0.85);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();

        ctx.fillStyle = colors.muted;
        ctx.fillText(String(val), pad.left - 8, y);
      }

      // Average WPM subtle reference line
      if (points.length > 1 && avgWpm > 0) {
        const avgY = yForVal(avgWpm);
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = withAlpha(colors.accent, 0.35);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, avgY);
        ctx.lineTo(pad.left + plotW, avgY);
        ctx.stroke();
        ctx.restore();
      }

      // X-axis second labels
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const labelEvery = Math.max(1, Math.ceil(points.length / 8));
      points.forEach((p, idx) => {
        if (idx === 0 || idx === points.length - 1 || idx % labelEvery === 0) {
          ctx.fillStyle = colors.muted;
          ctx.fillText(`${p.sec}s`, xForIndex(idx), pad.top + plotH + 8);
        }
      });

      function drawSeries(values, strokeColor, lineWidth, fillGradient = false, dashed = false) {
        if (!values.length) return;
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (dashed) ctx.setLineDash([5, 5]);

        ctx.beginPath();
        values.forEach((v, idx) => {
          const x = xForIndex(idx);
          const y = yForVal(v);
          if (idx === 0) {
            ctx.moveTo(x, y);
          } else {
            const prevX = xForIndex(idx - 1);
            const prevY = yForVal(values[idx - 1]);
            const midX = (prevX + x) / 2;
            ctx.bezierCurveTo(midX, prevY, midX, y, x, y);
          }
        });
        ctx.stroke();

        if (fillGradient && values.length > 1) {
          ctx.lineTo(xForIndex(values.length - 1), pad.top + plotH);
          ctx.lineTo(xForIndex(0), pad.top + plotH);
          ctx.closePath();
          const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
          grad.addColorStop(0, withAlpha(strokeColor, 0.24));
          grad.addColorStop(1, withAlpha(strokeColor, 0.0));
          ctx.fillStyle = grad;
          ctx.fill();
        }
        ctx.restore();
      }

      // Raw WPM dashed line
      drawSeries(points.map((p) => p.raw), colors.rawLine, 1.8, false, true);

      // Net WPM primary line + gradient fill
      drawSeries(points.map((p) => p.wpm), colors.accent, 2.6, true, false);

      // Points & error markers
      points.forEach((p, idx) => {
        const x = xForIndex(idx);
        const y = yForVal(p.wpm);

        if (points.length <= 35) {
          ctx.fillStyle = colors.accent;
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (p.errors > 0) {
          ctx.strokeStyle = colors.error;
          ctx.lineWidth = 2;
          const size = 3.5;
          ctx.beginPath();
          ctx.moveTo(x - size, y - size);
          ctx.lineTo(x + size, y + size);
          ctx.moveTo(x + size, y - size);
          ctx.lineTo(x - size, y + size);
          ctx.stroke();
        }
      });

      // Active hover crosshair & highlight ring
      if (activeIdx >= 0 && activeIdx < points.length) {
        const ax = xForIndex(activeIdx);
        const ay = yForVal(points[activeIdx].wpm);

        ctx.save();
        ctx.strokeStyle = withAlpha(colors.muted, 0.5);
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, pad.top);
        ctx.lineTo(ax, pad.top + plotH);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = colors.surface;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ax, ay, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }

    drawBase(-1);

    canvas.onmousemove = (e) => {
      if (!tooltipEl || !points.length) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      if (mx < pad.left - 10 || mx > pad.left + plotW + 10) {
        tooltipEl.classList.add("hidden");
        drawBase(-1);
        return;
      }

      let nearestIdx = 0;
      let bestDist = Infinity;
      points.forEach((_, idx) => {
        const d = Math.abs(xForIndex(idx) - mx);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = idx;
        }
      });

      drawBase(nearestIdx);

      const pt = points[nearestIdx];
      tooltipEl.innerHTML = `
        <div style="font-weight:700;margin-bottom:4px;color:${colors.text};">${pt.sec}s</div>
        <div>wpm: <strong style="color:${colors.accent}">${pt.wpm}</strong></div>
        <div>raw: <strong>${pt.raw}</strong></div>
        ${pt.errors ? `<div style="color:${colors.error}">errors: <strong>${pt.errors}</strong></div>` : ""}
      `;
      tooltipEl.classList.remove("hidden");

      const tipW = tooltipEl.offsetWidth || 105;
      const tipH = tooltipEl.offsetHeight || 68;
      const tx = Math.min(width - tipW - 8, Math.max(8, xForIndex(nearestIdx) - tipW / 2));
      const ty = Math.max(6, yForVal(pt.wpm) - tipH - 12);
      tooltipEl.style.left = `${tx}px`;
      tooltipEl.style.top = `${ty}px`;
    };

    canvas.onmouseleave = () => {
      if (tooltipEl) tooltipEl.classList.add("hidden");
      drawBase(-1);
    };
  }

  function rerender(canvas, tooltipEl) {
    if (lastData) render(canvas, tooltipEl, lastData);
  }

  return {
    render,
    rerender
  };
})();
