
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    // 1. Periksa autentikasi Owner
    const authorization = req.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          error: "Login Owner diperlukan.",
        },
        { status: 401 }
      );
    }

    const token = authorization.slice(7);

    // 2. Ambil konfigurasi Supabase
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      throw new Error("Konfigurasi Supabase belum lengkap.");
    }

    // 3. Buat client dengan token Owner
    const supabase = createClient(
      supabaseUrl,
      anonKey,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // 4. Validasi pengguna
    const {
      data: userData,
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !userData.user) {
      return NextResponse.json(
        {
          success: false,
          error: "Sesi login tidak valid.",
        },
        { status: 401 }
      );
    }

    // 5. Periksa hak akses Owner
    const {
      data: isOwner,
      error: roleError,
    } = await supabase.rpc("is_owner");

    if (roleError || isOwner !== true) {
      return NextResponse.json(
        {
          success: false,
          error: "Akses khusus Owner.",
        },
        { status: 403 }
      );
    }

    // 6. Ambil konfigurasi Google Sheets
    const webhookUrl =
      process.env.BADMINGTONG_SHEETS_WEBAPP_URL;

    const webhookSecret =
      process.env.BADMINGTONG_SHEETS_WEBHOOK_SECRET;

    if (!webhookUrl || !webhookSecret) {
      throw new Error(
        "Konfigurasi Google Sheets belum lengkap."
      );
    }

    // 7. Jalankan sinkronisasi Google Sheets
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        secret: webhookSecret,
      }),
      cache: "no-store",
      redirect: "follow",
    });

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(
        "Respons Google Apps Script tidak valid: " +
        responseText.slice(0, 300)
      );
    }

    if (!response.ok || !result.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            result.error ||
            "Sinkronisasi Google Sheets gagal.",
        },
        { status: 502 }
      );
    }

    // 8. Berhasil
    return NextResponse.json({
      success: true,
      message:
        "Spreadsheet BADMINGTONG berhasil diperbarui.",
    });

  } catch (error) {
    console.error(
      "Payment Tracker Sync Error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan server.",
      },
      { status: 500 }
    );
  }
}
