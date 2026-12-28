using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;

public class RawPrint {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public class DOCINFOW {
        [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
    }

    [DllImport("winspool.Drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPWStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern int StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOW di);

    [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);

    public static bool SendBytesToPrinter(string szPrinterName, byte[] bytes, out int win32Err) {
        win32Err = 0;
        int nLength = bytes != null ? bytes.Length : 0;
        if (nLength == 0) return true;

        GCHandle pinned = GCHandle.Alloc(bytes, GCHandleType.Pinned);
        IntPtr pBase = pinned.AddrOfPinnedObject();
        IntPtr hPrinter = IntPtr.Zero;

        DOCINFOW di = new DOCINFOW();
        di.pDocName = "SagraPOS Scontrino";
        di.pDataType = "RAW";

        bool bSuccess = false;
        try {
            if (OpenPrinter(szPrinterName, out hPrinter, IntPtr.Zero)) {
                if (StartDocPrinter(hPrinter, 1, di) > 0) {
                    if (StartPagePrinter(hPrinter)) {
                        int totalWritten = 0;
                        bSuccess = true;
                        while (totalWritten < nLength) {
                            int written = 0;
                            IntPtr pCurrent = new IntPtr(pBase.ToInt64() + totalWritten);
                            if (!WritePrinter(hPrinter, pCurrent, nLength - totalWritten, out written) || written <= 0) {
                                win32Err = Marshal.GetLastWin32Error();
                                bSuccess = false;
                                break;
                            }
                            totalWritten += written;
                        }
                        EndPagePrinter(hPrinter);
                    } else {
                        win32Err = Marshal.GetLastWin32Error();
                    }
                    EndDocPrinter(hPrinter);
                } else {
                    win32Err = Marshal.GetLastWin32Error();
                }
                ClosePrinter(hPrinter);
            } else {
                win32Err = Marshal.GetLastWin32Error();
            }
        } finally {
            pinned.Free();
        }
        return bSuccess;
    }

    private static bool ReadExact(Stream stream, byte[] buf, int count) {
        int offset = 0;
        while (offset < count) {
            int read = stream.Read(buf, offset, count - offset);
            if (read <= 0) return false;
            offset += read;
        }
        return true;
    }

    private static int RunDaemon() {
        Console.WriteLine("READY");
        Console.Out.Flush();

        Stream stdin = Console.OpenStandardInput();
        byte[] lenBuf = new byte[4];

        while (true) {
            if (!ReadExact(stdin, lenBuf, 4)) break;
            int nameLen = BitConverter.ToInt32(lenBuf, 0);
            if (nameLen <= 0 || nameLen > 4096) break;

            byte[] nameBytes = new byte[nameLen];
            if (!ReadExact(stdin, nameBytes, nameLen)) break;
            string printerName = Encoding.UTF8.GetString(nameBytes);

            if (!ReadExact(stdin, lenBuf, 4)) break;
            int dataLen = BitConverter.ToInt32(lenBuf, 0);
            if (dataLen < 0 || dataLen > 16 * 1024 * 1024) break;

            byte[] payload = new byte[dataLen];
            if (dataLen > 0 && !ReadExact(stdin, payload, dataLen)) break;

            int errCode;
            bool ok = SendBytesToPrinter(printerName, payload, out errCode);
            if (ok) {
                Console.WriteLine("OK");
            } else {
                Console.WriteLine("ERR:" + errCode);
            }
            Console.Out.Flush();
        }
        return 0;
    }

    public static int Main(string[] args) {
        if (args.Length >= 1 && args[0] == "--daemon") {
            return RunDaemon();
        }

        if (args.Length < 2) {
            Console.Error.WriteLine("Uso: RawPrint.exe <PrinterName> <FilePath> | RawPrint.exe --daemon");
            return 1;
        }

        string szPrinterName = args[0];
        string szFileName = args[1];

        if (!File.Exists(szFileName)) {
            Console.Error.WriteLine("File non trovato: " + szFileName);
            return 2;
        }

        byte[] bytes;
        try {
            bytes = File.ReadAllBytes(szFileName);
        } catch (Exception ex) {
            Console.Error.WriteLine("Errore lettura file: " + ex.Message);
            return 2;
        }

        int win32Err;
        if (SendBytesToPrinter(szPrinterName, bytes, out win32Err)) {
            Console.WriteLine("OK");
            return 0;
        } else {
            Console.Error.WriteLine("Errore invio dati alla stampante Win32 (" + win32Err + "): " + szPrinterName);
            return 3;
        }
    }
}
