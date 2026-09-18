// Verify basic signatures as well as the caller-controlled MIME label.
// This is not a malware scanner or a complete file decoder.
export function matchesFileSignature(buffer: Buffer, mime: string): boolean {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
    switch (mime) {
        case "image/jpeg":
        case "image/jpg": return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
        case "image/png": return buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
        case "application/pdf": return buffer.subarray(0,5).toString("ascii") === "%PDF-";
        case "image/webp": return buffer.subarray(0,4).toString("ascii") === "RIFF" && buffer.subarray(8,12).toString("ascii") === "WEBP";
        default: return false;
    }
}
