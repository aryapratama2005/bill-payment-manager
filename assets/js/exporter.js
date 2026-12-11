/* =========================================================
   EXPORTER — PNG / JPG / PDF (html2canvas + jsPDF) dan PRINT
   Hanya elemen bill (#bill-preview) yang dirender, bukan halaman.
   ========================================================= */
const Exporter = (() => {
  function waitImages(root) {
    const imgs = Array.from(root.querySelectorAll('img'));
    return Promise.all(imgs.map(img => (img.complete && img.naturalWidth) ? Promise.resolve() : new Promise(res => {
      img.onload = img.onerror = () => res();
    })));
  }
  async function waitFonts() {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) {}
  }

  /** Render bill ke canvas resolusi tinggi */
  async function toCanvas(bill) {
    if (typeof html2canvas !== 'function') throw new Error('Library html2canvas tidak termuat');
    const stage = document.getElementById('export-stage');
    stage.innerHTML = BillView.render(bill, { id: 'bill-preview-export' });
    const el = stage.firstElementChild;
    await waitFonts();
    await waitImages(el);
    try {
      return await html2canvas(el, {
        scale: 3,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: el.offsetWidth,
        height: el.offsetHeight,
        windowWidth: el.offsetWidth + 40
      });
    } finally {
      stage.innerHTML = '';
    }
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('Gagal membuat gambar')), type, quality);
    });
  }

  async function download(bill, format = 'png') {
    format = format.toLowerCase();
    const canvas = await toCanvas(bill);
    if (format === 'png') {
      U.downloadBlob(await canvasToBlob(canvas, 'image/png'), Calc.fileName(bill, 'png'));
    } else if (format === 'jpg' || format === 'jpeg') {
      U.downloadBlob(await canvasToBlob(canvas, 'image/jpeg', 0.95), Calc.fileName(bill, 'jpg'));
    } else if (format === 'pdf') {
      const { jsPDF } = window.jspdf || {};
      if (!jsPDF) throw new Error('Library jsPDF tidak termuat');
      const receipt = bill.template === 'receipt';
      // lebar halaman: A4 = 210mm, Letter = 215.9mm, struk = 80mm
      const paper = Store.state.settings.paper;
      const pageW = receipt ? 80 : (paper === 'LETTER' ? 215.9 : 210);
      const stdH = receipt ? null : (paper === 'LETTER' ? 279.4 : 297);
      const imgH = pageW * canvas.height / canvas.width;
      // tinggi halaman mengikuti konten agar tidak terpotong (minimal ukuran kertas standar)
      const pageH = stdH ? Math.max(stdH, imgH) : imgH;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pageW, pageH], compress: true });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pageW, imgH, undefined, 'FAST');
      pdf.setProperties({ title: bill.number, subject: bill.title, creator: 'Bill & Payment Manager' });
      pdf.save(Calc.fileName(bill, 'pdf'));
    } else {
      throw new Error('Format tidak dikenal');
    }
  }

  /** Print hanya bill */
  async function print(bill, paper) {
    paper = paper || Store.state.settings.paper || 'A4';
    if (paper === 'RECEIPT' && bill.template !== 'receipt') bill = { ...bill, template: 'receipt' };
    const area = document.getElementById('print-area');
    area.innerHTML = BillView.render(bill, { id: 'bill-print' });
    let pageStyle = document.getElementById('print-page-style');
    if (!pageStyle) {
      pageStyle = document.createElement('style');
      pageStyle.id = 'print-page-style';
      document.head.appendChild(pageStyle);
    }
    const receipt = paper === 'RECEIPT' || bill.template === 'receipt';
    const size = receipt ? '80mm auto' : (paper === 'LETTER' ? 'letter portrait' : 'A4 portrait');
    pageStyle.textContent = `@page { size: ${size}; margin: ${receipt ? '0' : '8mm'}; }`;
    document.body.classList.toggle('print-receipt', receipt);
    await waitImages(area);
    await waitFonts();
    const cleanup = () => {
      area.innerHTML = '';
      document.body.classList.remove('print-receipt');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  return { toCanvas, download, print };
})();
