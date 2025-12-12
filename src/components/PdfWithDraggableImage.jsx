import React, { useState, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import Draggable from 'react-draggable';
import { Resizable } from 're-resizable'; // 1. IMPORT INI
import { PDFDocument } from 'pdf-lib';
import download from 'downloadjs';

// Worker setup
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

const PdfDragger = () => {
  const [pdfFile, setPdfFile] = useState(null);
  const [pageDetails, setPageDetails] = useState(null);
  
  // Ref untuk Draggable (sekarang menunjuk ke div pembungkus)
  const draggableRef = useRef(null); 
  const pdfWrapperRef = useRef(null);

  const imageUrl = "https://placehold.co/600x400/EEE/31343C.png"; 

  const onFileChange = (event) => {
    if (event.target.files && event.target.files[0]) {
      setPdfFile(event.target.files[0]);
      setPageDetails(null);
    }
  };

  const onPageLoadSuccess = (page) => {
    setPageDetails({ width: page.width, height: page.height });
  };

  // --- LOGIKA DOWNLOAD (TIDAK PERLU DIUBAH, SUDAH OTOMATIS) ---
  const handleDownload = async () => {
    if (!pdfFile || !pdfWrapperRef.current) return;

    try {
      // 1. Cari elemen DOM
      const canvas = pdfWrapperRef.current.querySelector('canvas');
      const imageEl = pdfWrapperRef.current.querySelector('.signature-image'); // Kita cari class ini

      if (!canvas || !imageEl) {
        alert("Elemen belum siap");
        return;
      }

      // 2. Ambil Rect (Ini otomatis akan mengambil ukuran BARU hasil resize)
      const canvasRect = canvas.getBoundingClientRect();
      const imageRect = imageEl.getBoundingClientRect();

      // 3. Hitung Posisi
      const x_in_pixel = imageRect.left - canvasRect.left;
      const y_in_pixel = imageRect.top - canvasRect.top;

      // 4. Load PDF Logic
      const existingPdfBytes = await pdfFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(existingPdfBytes);
      const firstPage = pdfDoc.getPages()[0];
      const { width: pdfPageWidth, height: pdfPageHeight } = firstPage.getSize();

      // 5. Hitung Scale
      const scale = pdfPageWidth / canvasRect.width;

      const imageBytes = await fetch(imageUrl).then((res) => res.arrayBuffer());
      const embeddedImage = await pdfDoc.embedPng(imageBytes);

      // 6. Konversi Koordinat
      const finalX = x_in_pixel * scale;
      // Rumus Y (Bottom-Left origin)
      const finalY = pdfPageHeight - (y_in_pixel * scale) - (imageRect.height * scale);

      // 7. Gambar (Width & Height otomatis ikut ukuran resize karena imageRect.width sudah berubah)
      firstPage.drawImage(embeddedImage, {
        x: finalX,
        y: finalY,
        width: imageRect.width * scale, // <-- MAGIC HAPPENS HERE
        height: imageRect.height * scale,
      });

      const pdfBytes = await pdfDoc.save();
      download(pdfBytes, "signed-resized.pdf", "application/pdf");

    } catch (error) {
      console.error("Error:", error);
      alert("Gagal download: " + error.message);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h3>Upload PDF, Drag, Resize & Download</h3>
      
      <div style={{ marginBottom: '20px' }}>
        <input type="file" accept="application/pdf" onChange={onFileChange} />
        <button 
          onClick={handleDownload} 
          disabled={!pdfFile}
          style={{ marginLeft: '10px', padding: '5px 15px', cursor: 'pointer' }}
        >
          Download Result
        </button>
      </div>

      {pdfFile && (
        <div 
          ref={pdfWrapperRef}
          style={{ 
            marginTop: '20px',
            position: 'relative', 
            display: 'inline-block', 
            border: '1px solid black' 
          }}
        >
          <Document file={pdfFile}>
            <Page 
              pageNumber={1} 
              renderTextLayer={false}
              renderAnnotationLayer={false}
              onRenderSuccess={onPageLoadSuccess} 
              width={600} 
            /> 
          </Document>

          {pageDetails && (
            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 10 }}>
              
              {/* PERBAIKAN UX DIMULAI DI SINI */}
              
              <Draggable 
                nodeRef={draggableRef} 
                bounds="parent"
                // KUNCI PERBAIKAN: Jangan drag jika yang diklik adalah class 'resize-handle'
                cancel=".resize-handle" 
              >
                <div 
                  ref={draggableRef} 
                  style={{ width: 'fit-content', height: 'fit-content', position: 'absolute' }}
                >
                  <Resizable
                    defaultSize={{ width: 150, height: 100 }}
                    lockAspectRatio={true}
                    minWidth={50}
                    maxWidth={400}
                    // 1. Beri class khusus pada handle agar bisa dideteksi oleh 'cancel'
                    handleClasses={{
                      bottomRight: 'resize-handle',
                      topRight: 'resize-handle',
                      bottomLeft: 'resize-handle',
                      topLeft: 'resize-handle',
                    }}
                    // 2. Styling agar handle terlihat (Titik biru di pojok kanan bawah)
                    handleStyles={{
                      bottomRight: {
                        width: '15px',
                        height: '15px',
                        background: '#007bff', // Warna biru
                        borderRadius: '50%',   // Bulat
                        right: '-7px',         // Posisi agar pas di tengah garis
                        bottom: '-7px',
                        cursor: 'se-resize'    // Kursor panah miring
                      }
                    }}
                    // Enable handle mana saja yang aktif (misal cuma pojok kanan bawah)
                    enable={{
                      top:false, right:false, bottom:false, left:false,
                      topRight:true, bottomRight:true, bottomLeft:true, topLeft:true
                    }}
                    style={{ 
                      border: '1px dashed #007bff', // Border putus-putus biru saat aktif
                      position: 'relative'
                    }}
                  >
                    <img 
                      src={imageUrl} 
                      className="signature-image" 
                      alt="Signature" 
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        display: 'block',
                        pointerEvents: 'none' // Agar gambar tidak ke-highlight biru browser
                      }} 
                      draggable={false}
                    />
                  </Resizable>
                </div>
              </Draggable>

            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PdfDragger;