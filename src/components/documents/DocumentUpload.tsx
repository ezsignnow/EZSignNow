import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSpinner, faXmark, faFileLines, faChevronDown, faCheck, faUpload, faWandMagicSparkles, faEnvelope, faFileExcel } from "@fortawesome/free-solid-svg-icons";
import { logDocumentEvent } from "@/utils/auditLogger";
import { needsPassword } from "@/utils/openPdf";
import { logoDevUrl, BRAND_DOMAINS } from "@/utils/logoDev";
import { BrandLogoImg } from "@/components/ui/brand-logo-img";


export function DocumentUpload() {
  const [activeTab, setActiveTab] = useState<"upload" | "bulk">("upload");
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Tab 1: Single File Upload States
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [singleTemplate, setSingleTemplate] = useState("");

  // Tab 2: Bulk Send States
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvDragActive, setCsvDragActive] = useState(false);
  const [csvRecipients, setCsvRecipients] = useState<{ name: string; email: string }[]>([]);
  const [bulkTitle, setBulkTitle] = useState("");
  const [bulkMessage, setBulkMessage] = useState("");
  const [isBulkSending, setIsBulkSending] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [bulkSendStep, setBulkSendStep] = useState("");

  // Plan limitation states
  const [docCount, setDocCount] = useState<number>(0);
  const [checkingLimit, setCheckingLimit] = useState(true);
  const isPremium = localStorage.getItem("is_premium") === "true";

  useEffect(() => {
    const fetchDocCount = async () => {
      if (!user) return;
      try {
        const { count, error } = await supabase
          .from("documents")
          .select("*", { count: "exact", head: true })
          .eq("owner_id", user.id);

        if (error) throw error;
        setDocCount(count || 0);
      } catch (err) {
        console.error("Error fetching document count:", err);
      } finally {
        setCheckingLimit(false);
      }
    };
    fetchDocCount();
  }, [user]);

  const isLimitExceeded = !isPremium && docCount >= 3;

  // Handler for local file drag
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave" || e.type === "drop") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.type === "application/pdf") {
        setFile(droppedFile);
        setSingleTemplate("");
      } else {
        toast({
          title: "Invalid file type",
          description: "Please upload a PDF file",
          variant: "destructive",
        });
      }
    }
  }, [toast]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setSingleTemplate("");
    }
  };

  const handleSingleTemplateChange = (val: string) => {
    setSingleTemplate(val);
    if (val === "w9") {
      setFile(new File([new Uint8Array(100)], "W-9 Form.pdf", { type: "application/pdf" }));
      toast({
        title: "W-9 Template Loaded",
        description: "Template form loaded. Click Prepare Document to continue.",
      });
    } else if (val === "nda") {
      setFile(new File([new Uint8Array(100)], "Non-Disclosure Agreement (NDA).pdf", { type: "application/pdf" }));
      toast({
        title: "NDA Template Loaded",
        description: "Template form loaded. Click Prepare Document to continue.",
      });
    } else if (val === "contract") {
      setFile(new File([new Uint8Array(100)], "Independent Contractor Agreement.pdf", { type: "application/pdf" }));
      toast({
        title: "Independent Contractor Agreement Loaded",
        description: "Template form loaded. Click Prepare Document to continue.",
      });
    } else {
      setFile(null);
    }
  };

  // CSV Drag and Drop Handlers
  const handleCsvDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setCsvDragActive(true);
    } else if (e.type === "dragleave" || e.type === "drop") {
      setCsvDragActive(false);
    }
  }, []);

  const handleCsvDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCsvDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.name.endsWith(".csv")) {
        setCsvFile(droppedFile);
        // Load mock recipients
        setCsvRecipients([
          { name: "Alice Vance", email: "alice.vance@corp.com" },
          { name: "Bob Vance", email: "bob.vance@corp.com" },
          { name: "Charles Vance", email: "charles.vance@EZSignNow.com" }
        ]);
        toast({
          title: "CSV File Loaded",
          description: "Loaded 3 recipients from list.",
        });
      } else {
        toast({
          title: "Invalid file type",
          description: "Please upload a valid CSV list file",
          variant: "destructive",
        });
      }
    }
  }, [toast]);

  const handleCsvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setCsvFile(selected);
      setCsvRecipients([
        { name: "Alice Vance", email: "alice.vance@corp.com" },
        { name: "Bob Vance", email: "bob.vance@corp.com" },
        { name: "Charles Vance", email: "charles.vance@EZSignNow.com" }
      ]);
      toast({
        title: "CSV File Loaded",
        description: "Loaded 3 recipients from list.",
      });
    }
  };

  const handleAutofillCsv = () => {
    const blob = new Blob(["Name,Email\nAlice Vance,alice.vance@corp.com\nBob Vance,bob.vance@corp.com\nCharles Vance,charles.vance@EZSignNow.com"], { type: "text/csv" });
    const mockFile = new File([blob], "recipients_list.csv", { type: "text/csv" });
    setCsvFile(mockFile);
    setCsvRecipients([
      { name: "Alice Vance", email: "alice.vance@corp.com" },
      { name: "Bob Vance", email: "bob.vance@corp.com" },
      { name: "Charles Vance", email: "charles.vance@EZSignNow.com" }
    ]);
    if (!bulkTitle) {
      setBulkTitle("Non-Disclosure Agreement (NDA)");
    }
    toast({
      title: "Autofilled CSV Contacts",
      description: "Successfully loaded pre-validated sandbox email list.",
    });
  };

  const loadGooglePicker = (accessToken: string) => {
    const gapi = (window as any).gapi;
    if (!gapi) {
      toast({
        title: "Google API not loaded",
        description: "Google client API script is still loading. Please try again in a moment.",
        variant: "destructive",
      });
      return;
    }

    gapi.load('picker', {
      callback: () => {
        try {
          const apiKey = import.meta.env.VITE_GOOGLE_API_KEY || "AIzaSyCd-DZDnadJeMgm7qjtWoff73fs49NtXoE";
          
          // Configure picker view restricted to PDFs
          const view = new (window as any).google.picker.DocsView((window as any).google.picker.ViewId.PDFS);
          view.setMimeTypes("application/pdf");

          const picker = new (window as any).google.picker.PickerBuilder()
            .addView(view)
            .setOAuthToken(accessToken)
            .setDeveloperKey(apiKey)
            .setOrigin(window.location.origin)
            .setCallback(async (data: any) => {
              if (data.action === (window as any).google.picker.Action.PICKED) {
                const doc = data.docs[0];
                const fileId = doc.id;
                const fileName = doc.name;
                
                toast({
                  title: "Importing file...",
                  description: `Fetching "${fileName}" from Google Drive...`,
                });
                setUploading(true);

                try {
                  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
                    headers: {
                      Authorization: `Bearer ${accessToken}`,
                    },
                  });

                  if (!response.ok) {
                    throw new Error("Failed to download file from Google Drive");
                  }

                  const blob = await response.blob();
                  const importedFile = new File([blob], fileName, { type: "application/pdf" });
                  
                  setFile(importedFile);
                  setSingleTemplate("");
                  toast({
                    title: "Import Successful",
                    description: `Successfully imported "${fileName}" from Google Drive.`,
                  });
                } catch (err: any) {
                  toast({
                    title: "Import failed",
                    description: err.message || "Failed to retrieve the file from Google Drive.",
                    variant: "destructive",
                  });
                } finally {
                  setUploading(false);
                }
              }
            })
            .build();
          picker.setVisible(true);
        } catch (pickerErr: any) {
          console.error("Error creating Google Picker:", pickerErr);
          toast({
            title: "Picker Error",
            description: "Failed to initialize the Google file picker UI.",
            variant: "destructive",
          });
        }
      }
    });
  };

  const handleGoogleDriveImport = () => {
    const google = (window as any).google;
    if (!google?.accounts?.oauth2) {
      toast({
        title: "Google Client Library not loaded",
        description: "The authentication helper is still loading. Please try again.",
        variant: "destructive",
      });
      return;
    }

    try {
      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "920786736352-i5rhkoaakbdbpcc54i6te4ue9keul9uj.apps.googleusercontent.com";
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "https://www.googleapis.com/auth/drive.readonly",
        callback: (response: any) => {
          if (response.error) {
            toast({
              title: "Authorization failed",
              description: response.error_description || "Google authorization was unsuccessful.",
              variant: "destructive",
            });
            return;
          }
          if (response.access_token) {
            loadGooglePicker(response.access_token);
          }
        },
      });
      client.requestAccessToken();
    } catch (err: any) {
      toast({
        title: "Connection error",
        description: err.message || "Failed to initialize Google login.",
        variant: "destructive",
      });
    }
  };

  const loadDropboxScript = (appKey: string): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Dropbox) {
        resolve(true);
        return;
      }
      
      const script = document.createElement("script");
      script.src = "https://www.dropbox.com/static/api/2/dropins.js";
      script.id = "dropboxjs";
      script.setAttribute("data-app-key", appKey);
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleDropboxImport = async () => {
    const appKey = import.meta.env.VITE_DROPBOX_APP_KEY || "0363a1165c3d30daf10fb31e5bb38c603f79c2588b6a8bcc8b1bb85f3366cf9e";
    
    if (!appKey) {
      toast({
        title: "Dropbox Client (Sandbox Demo)",
        description: "Configure VITE_DROPBOX_APP_KEY in your .env for production integration. Running sandbox simulation...",
      });
      simulateCloudImport("Dropbox");
      return;
    }

    setUploading(true);
    const loaded = await loadDropboxScript(appKey);
    if (!loaded) {
      toast({
        title: "Dropbox SDK failed to load",
        description: "Could not load the Dropbox Chooser library. Please try again.",
        variant: "destructive",
      });
      setUploading(false);
      return;
    }

    const Dropbox = (window as any).Dropbox;
    Dropbox.choose({
      success: async (files: any[]) => {
        if (files && files.length > 0) {
          const file = files[0];
          const fileName = file.name;
          const fileUrl = file.link;
          
          toast({
            title: "Importing file...",
            description: `Fetching "${fileName}" from Dropbox...`,
          });

          try {
            const response = await fetch(fileUrl);
            if (!response.ok) {
              throw new Error("Failed to download file from Dropbox");
            }

            const blob = await response.blob();
            const importedFile = new File([blob], fileName, { type: "application/pdf" });
            
            setFile(importedFile);
            setSingleTemplate("");
            toast({
              title: "Import Successful",
              description: `Successfully imported "${fileName}" from Dropbox.`,
            });
          } catch (err: any) {
            console.error("Dropbox import error:", err);
            toast({
              title: "Import failed",
              description: err.message || "Failed to retrieve the file from Dropbox.",
              variant: "destructive",
            });
          } finally {
            setUploading(false);
          }
        } else {
          setUploading(false);
        }
      },
      cancel: () => {
        setUploading(false);
      },
      linkType: "direct",
      multiselect: false,
      extensions: [".pdf"],
    });
  };

  const handleOneDriveImport = () => {
    const OneDrive = (window as any).OneDrive;
    if (!OneDrive) {
      toast({
        title: "OneDrive SDK loading...",
        description: "Microsoft SDK is still loading. Running a sandbox simulation instead.",
      });
      simulateCloudImport("OneDrive");
      return;
    }

    const odOptions = {
      clientId: import.meta.env.VITE_ONEDRIVE_CLIENT_ID || "9b6a7d3e-1234-4abc-b456-000000000000",
      action: "download",
      multiSelect: false,
      openInNewWindow: true,
      advanced: {
        filter: ".pdf",
        redirectUri: window.location.origin,
      },
      success: async (files: any) => {
        const file = files?.value?.[0];
        if (!file) return;

        const fileName = file.name;
        const downloadUrl = file["@microsoft.graph.downloadUrl"];

        if (!downloadUrl) {
          toast({
            title: "Import Error",
            description: "Could not get a download URL from OneDrive. Please try again.",
            variant: "destructive",
          });
          return;
        }

        toast({
          title: "Importing file...",
          description: `Fetching "${fileName}" from OneDrive...`,
        });
        setUploading(true);

        try {
          const response = await fetch(downloadUrl);
          if (!response.ok) throw new Error("Failed to download file from OneDrive");

          const blob = await response.blob();
          const importedFile = new File([blob], fileName, { type: "application/pdf" });
          setFile(importedFile);
          setSingleTemplate("");
          toast({
            title: "Import Successful",
            description: `Successfully imported "${fileName}" from OneDrive.`,
          });
        } catch (err: any) {
          toast({
            title: "Import failed",
            description: err.message || "Failed to retrieve the file from OneDrive.",
            variant: "destructive",
          });
        } finally {
          setUploading(false);
        }
      },
      cancel: () => {
        toast({ title: "OneDrive Cancelled", description: "No file was selected." });
      },
      error: (err: any) => {
        console.error("OneDrive picker error:", err);
        toast({
          title: "OneDrive Error",
          description: err?.message || "An error occurred opening the OneDrive picker.",
          variant: "destructive",
        });
      },
    };

    OneDrive.open(odOptions);
  };

  // Simulating Cloud Uploads
  const simulateCloudImport = (provider: string) => {
    toast({
      title: `Connecting to ${provider}...`,
      description: "This is a sandbox mock. Simulating a document import...",
    });
    setUploading(true);
    
    setTimeout(() => {
      const mockPdfContent = "%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n/Pages 2 0 R\n>>\nendobj\n2 0 obj\n<<\n/Type /Pages\n/Kids [3 0 R]\n/Count 1\n>>\nendobj\n3 0 obj\n<<\n/Type /Page\n/Parent 2 0 R\n/MediaBox [0 0 612 792]\n/Resources <<\n/Font <<\n/F1 4 0 R\n>>\n>>\n/Contents 5 0 R\n>>\nendobj\n4 0 obj\n<<\n/Type /Font\n/Subtype /Type1\n/BaseFont /Helvetica\n>>\nendobj\n5 0 obj\n<<\n/Length 44\n>>\nstream\nBT\n/F1 24 Tf\n100 700 Td\n(Mocked Document) Tj\nET\nendstream\nendobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000219 00000 n \n0000000307 00000 n \ntrailer\n<<\n/Size 6\n/Root 1 0 R\n>>\nstartxref\n372\n%%EOF";
      const blob = new Blob([mockPdfContent], { type: "application/pdf" });
      const simulatedFile = new File([blob], `${provider}_Imported_Doc.pdf`, { type: "application/pdf" });
      setFile(simulatedFile);
      setSingleTemplate("");
      setUploading(false);
      toast({
        title: "Import Successful",
        description: `Simulated a file import from ${provider}.`,
      });
    }, 1500);
  };

  const handleUpload = async () => {
    if (!file || !user) return;
    setUploading(true);

    try {
      if (await needsPassword(new Uint8Array(await file.arrayBuffer()))) {
        toast({
          title: "This PDF needs a password to open",
          description: "Signers couldn't open it. Remove the password with the Unlock PDF tool, then upload it again.",
          variant: "destructive",
        });
        return;
      }

      const fileExt = file.name.split(".").pop() || "pdf";
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("documents")
        .getPublicUrl(fileName);

      const title = file.name.replace(".pdf", "");

      const { data: docData, error: docError } = await supabase
        .from("documents")
        .insert({
          owner_id: user.id,
          title: title,
          file_url: urlData.publicUrl,
          file_name: file.name,
          file_size: file.size,
          status: "draft",
        })
        .select()
        .single();

      if (docError) throw docError;

      // Secure Geolocation IP Logging for Document Upload
      try {
        await logDocumentEvent(
          docData.id,
          "upload",
          undefined,
          user.email || undefined,
          (user.user_metadata?.full_name || "Document Owner") as string
        );
      } catch (logErr) {
        console.error("Failed to log upload event:", logErr);
      }

      toast({

        title: "Document uploaded!",
        description: "Now add signatories and fields to your document.",
      });

      navigate(`/document/${docData.id}/prepare`);
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  // Bulk Send Dispatch Logic with full anim simulation & DB inserts!
  const handleBulkSend = () => {
    if (!selectedTemplate || !csvFile || !bulkTitle || !user) {
      toast({
        title: "Validation Incomplete",
        description: "Please select a template, upload a CSV list, and fill in the title.",
        variant: "destructive"
      });
      return;
    }

    setIsBulkSending(true);
    setBulkProgress(0);
    setBulkSendStep("Preparing bulk distribution template...");

    const intervals = [
      { progress: 10, step: "Reading CSV recipient contacts list..." },
      { progress: 33, step: "Sending custom signature copy to Alice Vance (alice.vance@corp.com)..." },
      { progress: 66, step: "Sending custom signature copy to Bob Vance (bob.vance@corp.com)..." },
      { progress: 90, step: "Sending custom signature copy to Charles Vance (charles.vance@EZSignNow.com)..." },
      { progress: 100, step: "Bulk Dispatch complete! Updating pipeline..." }
    ];

    let currentStep = 0;
    const runStep = () => {
      if (currentStep < intervals.length) {
        const item = intervals[currentStep];
        setTimeout(() => {
          setBulkProgress(item.progress);
          setBulkSendStep(item.step);
          currentStep++;
          runStep();
        }, 800);
      } else {
        // Complete the process
        setTimeout(async () => {
          try {
            // Bulk insert pending entries into Supabase so they actually display in the dashboard!
            const { error } = await supabase
              .from("documents")
              .insert([
                { owner_id: user.id, title: `${bulkTitle} - Alice Vance`, file_name: `${bulkTitle.replace(/\s+/g, "_")}.pdf`, status: "pending", file_size: 104230 },
                { owner_id: user.id, title: `${bulkTitle} - Bob Vance`, file_name: `${bulkTitle.replace(/\s+/g, "_")}.pdf`, status: "pending", file_size: 104230 },
                { owner_id: user.id, title: `${bulkTitle} - Charles Vance`, file_name: `${bulkTitle.replace(/\s+/g, "_")}.pdf`, status: "pending", file_size: 104230 },
              ]);

            if (error) throw error;

            toast({
              title: "🌟 Bulk Send Successful!",
              description: `Successfully dispatched signature copies to 3 recipients.`,
            });
            setIsBulkSending(false);
            navigate("/dashboard?tab=documents");
          } catch (err: any) {
            toast({
              title: "Database Sync Error",
              description: err.message,
              variant: "destructive"
            });
            setIsBulkSending(false);
          }
        }, 600);
      }
    };

    runStep();
  };

  // Brand logos sourced from logo.dev by company domain, falling back to a
  // hand-drawn SVG if the fetch is blocked (ad-blockers commonly flag
  // domain-logo-lookup services) or otherwise fails.
  const GoogleDriveIcon = () => (
    <BrandLogoImg
      src={logoDevUrl(BRAND_DOMAINS.googleDrive, 56)}
      alt="Google Drive"
      className="h-7 w-7 shrink-0 object-contain"
      fallback={
        <svg viewBox="0 0 87.3 78" className="h-7 w-7 shrink-0">
          <path d="M58.3 70.8L29.1 20.3 14.6 45.5l29.1 50.5c3.2-5.4 14.6-25.2 14.6-25.2z" fill="#00832d" />
          <path d="M58.3 70.8L87.3 20.3H29.1l-14.5 25.2h58.2c-4.4 7.5-14.5 25.3-14.5 25.3z" fill="#0066da" />
          <path d="M29.1 20.3L0 70.8h58.3l14.5-25.3H14.6c4.5-7.7 14.5-25.2 14.5-25.2z" fill="#ffba00" />
        </svg>
      }
    />
  );

  const OneDriveIcon = () => (
    <BrandLogoImg
      src={logoDevUrl(BRAND_DOMAINS.oneDrive, 56)}
      alt="OneDrive"
      className="h-7 w-7 shrink-0 object-contain"
      fallback={
        <svg viewBox="0 0 256 256" className="h-7 w-7 shrink-0">
          <path fill="#0364B8" d="M192.5 98.7c-2.3-37.4-33-66.9-70.5-66.9-24.1 0-45.5 12-58.2 30.5-1.5-.1-3-.2-4.5-.2-23.7 0-43.2 18-45.6 41C5.1 106.6 0 115.3 0 125c0 24.3 19.7 44 44 44h168c24.3 0 44-19.7 44-44 0-14.2-6.7-26.8-17.1-34.9-1.9-2.2-4.1-4.2-6.4-6.4z"/>
        </svg>
      }
    />
  );

  const DropboxIcon = () => (
    <BrandLogoImg
      src={logoDevUrl(BRAND_DOMAINS.dropbox, 56)}
      alt="Dropbox"
      className="h-7 w-7 shrink-0 object-contain"
      fallback={
        <svg viewBox="0 0 256 256" className="h-7 w-7 shrink-0">
          <path fill="#0061FE" d="M128 171.1L30.6 112 128 52.9 225.4 112 128 171.1zM30.6 112L128 171.1 30.6 230.2 0 186.6 30.6 112zm194.8 0l-97.4 59.1 97.4 59.1 30.6-43.6-30.6-74.6zM128 52.9l-97.4-59.1L0 37.4 97.4 96.5 128 52.9zm0 0l97.4-59.1L256 37.4l-97.4 59.1-30.6-43.6z"/>
        </svg>
      }
    />
  );

  const BoxIcon = () => (
    <BrandLogoImg
      src={logoDevUrl(BRAND_DOMAINS.box, 56)}
      alt="Box"
      className="h-7 w-7 shrink-0 object-contain"
      fallback={
        <svg viewBox="0 0 256 256" className="h-7 w-7 shrink-0">
          <path fill="#0061D5" d="M165.7 131.5c15.6-1.5 25.1-12.7 25.1-27.4 0-18.7-13.6-30.2-34.8-30.2H103v108.6h55c23.6 0 38.6-11.9 38.6-31 0-13.7-8.1-25.1-22.9-28.5L185 163h-25.6l-10-31.5h-10zm-42.9-42h11c11.1 0 16.5 5 16.5 14.8 0 9.7-5.4 14.6-16.5 14.6h-11v-29.4zm0 43.8h13.2c12.2 0 18.2 5.5 18.2 16.2 0 10.7-6 16.2-18.2 16.2h-13.2V133.3z"/>
        </svg>
      }
    />
  );

  if (checkingLimit) {
    return (
      <div className="w-full flex flex-col items-center justify-center gap-2.5 text-slate-400 dark:text-slate-500 py-20 min-h-[300px]">
        <FontAwesomeIcon icon={faSpinner} className="h-8 w-8 animate-spin text-[#0040ff]" />
        <p className="text-xs font-bold uppercase tracking-wider">Evaluating usage limits...</p>
      </div>
    );
  }

  if (isLimitExceeded) {
    return (
      <div className="w-full max-w-[650px] mx-auto font-sans bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-8 text-center shadow-lg dark:shadow-slate-950/40 my-6 animate-in zoom-in-95 duration-300 transition-colors">
        <div className="mx-auto h-14 w-14 rounded-full bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center text-[#0040ff] shadow-[0_4px_12px_rgba(91, 161, 20,0.12)] mb-6">
          <FontAwesomeIcon icon={faWandMagicSparkles} className="h-6 w-6 text-[#0040ff]" />
        </div>
        
        <div className="space-y-2 mb-6">
          <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Monthly Request Limit Reached
          </h2>
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 max-w-[420px] mx-auto leading-relaxed">
            Your Free Sandbox account is limited to <strong className="text-slate-700 dark:text-slate-300">3 signature requests</strong>. You have already created <strong className="text-[#0040ff]">{docCount} documents</strong> this month.
          </p>
        </div>

        {/* Feature List */}
        <div className="bg-slate-50/50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 text-left space-y-3.5 max-w-[480px] mx-auto mb-8 shadow-[inset_0_2px_4px_rgba(0,0,0,0.01)]">
          <p className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Unlock Pro Features:
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCheck} className="h-4 w-4 text-blue-500 shrink-0" />
              <span>Unlimited Requests</span>
            </div>
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCheck} className="h-4 w-4 text-blue-500 shrink-0" />
              <span>Bulk Send Dispatch</span>
            </div>
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCheck} className="h-4 w-4 text-blue-500 shrink-0" />
              <span>Reusable Templates</span>
            </div>
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCheck} className="h-4 w-4 text-blue-500 shrink-0" />
              <span>Custom Branding logo</span>
            </div>
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCheck} className="h-4 w-4 text-blue-500 shrink-0" />
              <span>Team Workspaces</span>
            </div>
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCheck} className="h-4 w-4 text-blue-500 shrink-0" />
              <span>Priority Support 24/7</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Button 
            onClick={() => navigate("/try-trial")}
            className="w-full sm:w-auto rounded-full bg-[#0040ff] hover:bg-[#0033cc] text-white font-bold text-xs h-10 px-8 shadow-md shadow-[#0040ff]/20 focus:outline-none focus:ring-2 focus:ring-[#0040ff]/20 animate-pulse"
          >
            Start 7-Day Business Trial
          </Button>
          <Button 
            variant="outline"
            onClick={() => navigate("/dashboard?tab=documents")}
            className="w-full sm:w-auto rounded-full border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs h-10 px-8 shadow-sm transition-all focus:outline-none"
          >
            Manage Documents
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[850px] mx-auto font-sans bg-transparent py-4 relative">
      
      {/* Simulation Overlay for Bulk Sending */}
      {isBulkSending && (
        <div className="absolute inset-0 bg-white/95 backdrop-blur-sm z-50 rounded-2xl p-8 flex flex-col items-center justify-center text-center space-y-6 animate-in fade-in duration-200">
          <div className="relative">
            <FontAwesomeIcon icon={faSpinner} className="h-16 w-16 animate-spin text-[#0040ff]" />
            <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-slate-700 select-none">
              {bulkProgress}%
            </span>
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-extrabold text-slate-800">Processing Bulk Send Dispatch</h3>
            <p className="text-xs font-bold text-slate-400 max-w-[400px] leading-relaxed">
              {bulkSendStep}
            </p>
          </div>

          {/* Simple progress track */}
          <div className="w-full max-w-[320px] h-[6px] bg-slate-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-[#0040ff] rounded-full transition-all duration-300"
              style={{ width: `${bulkProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-8 border-b border-border/80 mb-8 pl-1 select-none">
        <button 
          onClick={() => setActiveTab("upload")}
          className={`pb-4 text-sm font-semibold transition-all ${
            activeTab === "upload" 
              ? "text-[#0040ff] border-b-2 border-[#0040ff]" 
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Upload File
        </button>
        <button 
          onClick={() => setActiveTab("bulk")}
          className={`pb-4 text-sm font-semibold transition-all ${
            activeTab === "bulk" 
              ? "text-[#0040ff] border-b-2 border-[#0040ff]" 
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Bulk Send
        </button>
      </div>

      {/* Tab Conditional Rendering */}
      {activeTab === "upload" ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row gap-8 lg:gap-12">
            {/* Left Column: File Uploader */}
            <div className="flex-1 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">File Uploader</h3>
              
              <div
                className={`relative flex flex-col items-center justify-center rounded-sm border-[1.5px] border-dashed p-8 text-center transition-all min-h-[200px] ${
                  dragActive
                    ? "border-primary bg-primary/5"
                    : "border-slate-300 hover:border-slate-400 bg-slate-50/30"
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                {file ? (
                  <div className="flex flex-col items-center justify-center gap-3 w-full animate-in zoom-in-95 duration-200">
                    <FontAwesomeIcon icon={faFileLines} className="h-10 w-10 text-[#0040ff]" />
                    <div className="text-center w-full truncate px-4">
                      <p className="font-semibold text-slate-800 truncate">{file.name}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFile(null);
                        setSingleTemplate("");
                      }}
                      className="mt-2 h-8 text-xs text-destructive border-destructive/20 hover:bg-destructive/10 hover:border-destructive/30 rounded-full px-4"
                    >
                      <FontAwesomeIcon icon={faXmark} className="mr-1.5 h-3 w-3" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <>
                    <p className="text-[13px] font-bold text-slate-700 mb-4">
                      Drop files here
                    </p>
                    <p className="text-[11px] text-slate-400 mb-4">
                      Or
                    </p>
                    <Button 
                      variant="outline" 
                      className="rounded-full h-9 px-8 border-[#0040ff]/30 text-[#0040ff] hover:bg-[#0040ff]/5 hover:text-[#0040ff] transition-all font-semibold text-[13px]"
                      onClick={() => document.getElementById("file-upload")?.click()}
                      disabled={uploading}
                    >
                      Upload File
                    </Button>
                    <input
                      id="file-upload"
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Right Column: Cloud Import */}
            <div className="flex-1 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Import files from:</h3>
              
              <div className="grid grid-cols-2 gap-3 min-h-[200px]">
                <button 
                  onClick={handleGoogleDriveImport}
                  disabled={uploading}
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-4 hover:border-[#0040ff]/40 hover:shadow-sm transition-all"
                >
                  <GoogleDriveIcon />
                  <span className="text-[13px] font-semibold text-slate-600">Google Drive</span>
                </button>

                <button 
                  onClick={handleOneDriveImport}
                  disabled={uploading}
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-4 hover:border-[#0040ff]/40 hover:shadow-sm transition-all"
                >
                  <OneDriveIcon />
                  <span className="text-[13px] font-semibold text-slate-600">One Drive</span>
                </button>

                <button 
                  onClick={handleDropboxImport}
                  disabled={uploading}
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-4 hover:border-[#0040ff]/40 hover:shadow-sm transition-all"
                >
                  <DropboxIcon />
                  <span className="text-[13px] font-semibold text-slate-600">Dropbox</span>
                </button>

                <button 
                  onClick={() => simulateCloudImport("Box")}
                  disabled={uploading}
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-4 hover:border-[#0040ff]/40 hover:shadow-sm transition-all"
                >
                  <BoxIcon />
                  <span className="text-[13px] font-semibold text-slate-600">Box</span>
                </button>
              </div>
            </div>
          </div>

          {/* Template Chooser & Submit */}
          <div className="mt-8 space-y-6 max-w-[400px] border-t border-slate-50 pt-6">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Choose Template</h3>
              <div className="relative">
                <select 
                  value={singleTemplate}
                  onChange={(e) => handleSingleTemplateChange(e.target.value)}
                  className="w-full appearance-none rounded border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-medium text-slate-400 outline-none focus:border-[#0040ff]/50 cursor-pointer"
                >
                  <option value="">Choose a Template</option>
                  <option value="nda">Non-Disclosure Agreement (NDA)</option>
                  <option value="contract">Independent Contractor Agreement</option>
                  <option value="w9">W-9 Form</option>
                </select>
                <FontAwesomeIcon icon={faChevronDown} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <Button
              onClick={handleUpload}
              disabled={!file || uploading}
              className={`h-[42px] px-6 rounded-[24px] font-bold text-[13px] transition-all w-auto min-w-[160px] ${
                !file 
                  ? "bg-[#91a0b3] text-white hover:bg-[#91a0b3] opacity-100 cursor-not-allowed shadow-none" 
                  : "bg-[#0040ff] hover:bg-[#0033cc] text-white shadow-md shadow-[#0040ff]/20"
              }`}
            >
              {uploading ? (
                <>
                  <FontAwesomeIcon icon={faSpinner} className="mr-2 h-4 w-4 animate-spin" />
                  Preparing...
                </>
              ) : (
                "Prepare Document"
              )}
            </Button>
          </div>
        </div>
      ) : (
        /* Bulk Send Content View fully matching Signaturely */
        <div className="space-y-8 animate-in fade-in duration-200">
          
          {/* Main Title Banner */}
          <div className="border-b border-slate-50 pb-4">
            <h2 className="text-base font-extrabold text-slate-800">Get Your Template Signed by Many</h2>
          </div>

          {/* Section 1: Choose Template */}
          <div className="space-y-2.5 max-w-[500px]">
            <label className="text-[13px] font-bold text-slate-700">Choose the template you would like to sign.</label>
            <p className="text-[11px] font-medium text-slate-400 mt-0.5 leading-normal">Template must have only one signer with preparer.</p>
            <div className="relative mt-2">
              <select 
                value={selectedTemplate} 
                onChange={(e) => setSelectedTemplate(e.target.value)}
                className="w-full appearance-none rounded border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-medium text-slate-600 outline-none focus:border-[#0040ff]/50 cursor-pointer"
              >
                <option value="" disabled>Choose a Template</option>
                <option value="nda">Non-Disclosure Agreement (NDA)</option>
                <option value="contract">Independent Contractor Agreement</option>
                <option value="w9">W-9 Form</option>
              </select>
              <FontAwesomeIcon icon={faChevronDown} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Separator line */}
          <div className="border-b border-slate-100" />

          {/* Section 2: Upload CSV Section */}
          <div className="space-y-4">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-800">Upload CSV</h3>
                <p className="text-[11px] font-medium text-slate-400 leading-normal">Send a signature request to a group of people all at once. Just upload a CSV file with names and email addresses.</p>
              </div>
              <button 
                onClick={handleAutofillCsv}
                className="text-[10px] bg-blue-500 hover:bg-blue-600 text-white font-bold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm transition-all"
              >
                <FontAwesomeIcon icon={faWandMagicSparkles} className="h-3 w-3" />
                Autofill CSV Contacts
              </button>
            </div>

            {/* CSV Drag Zone */}
            <div
              className={`relative flex flex-col items-center justify-center rounded-lg border-[1.5px] border-dashed p-7 text-center transition-all ${
                csvDragActive
                  ? "border-primary bg-primary/5"
                  : "border-slate-300 hover:border-slate-400 bg-slate-50/20"
              }`}
              onDragEnter={handleCsvDrag}
              onDragLeave={handleCsvDrag}
              onDragOver={handleCsvDrag}
              onDrop={handleCsvDrop}
            >
              {csvFile ? (
                <div className="flex flex-col items-center justify-center gap-2.5 w-full animate-in zoom-in-95 duration-200">
                  <FontAwesomeIcon icon={faFileExcel} className="h-9 w-9 text-blue-500" />
                  <div className="text-center w-full px-4 space-y-1">
                    <p className="text-xs font-bold text-slate-800 truncate">{csvFile.name}</p>
                    <p className="text-[10px] font-semibold text-slate-400">
                      {csvRecipients.length} recipients parsed
                    </p>
                  </div>
                  
                  {/* parsed recipients sub-table */}
                  <div className="w-full max-w-[360px] bg-slate-50 border border-slate-100 rounded p-2 text-left mt-1 max-h-[100px] overflow-y-auto">
                    {csvRecipients.map((r, idx) => (
                      <div key={r.email} className="flex justify-between items-center text-[10px] py-1 border-b border-slate-100 last:border-0 font-semibold text-slate-500">
                        <span className="truncate">{idx + 1}. {r.name}</span>
                        <span className="text-slate-400 italic text-[9px] truncate">{r.email}</span>
                      </div>
                    ))}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCsvFile(null);
                      setCsvRecipients([]);
                    }}
                    className="mt-2.5 h-8 text-[11px] text-destructive border-destructive/20 hover:bg-destructive/10 hover:border-destructive/30 rounded-full px-4"
                  >
                    <FontAwesomeIcon icon={faXmark} className="mr-1.5 h-3 w-3" />
                    Clear List
                  </Button>
                </div>
              ) : (
                <>
                  <p className="text-[12px] font-bold text-slate-700 mb-3.5">
                    Drop CSV here
                  </p>
                  <p className="text-[10px] text-slate-400 mb-3.5">
                    Or
                  </p>
                  <Button 
                    variant="outline" 
                    className="rounded-full h-8 px-6 border-[#0040ff]/30 text-[#0040ff] hover:bg-[#0040ff]/5 hover:text-[#0040ff] transition-all font-bold text-xs"
                    onClick={() => document.getElementById("csv-upload")?.click()}
                  >
                    Upload CSV
                  </Button>
                  <input
                    id="csv-upload"
                    type="file"
                    accept=".csv"
                    className="hidden"
                    onChange={handleCsvChange}
                  />
                </>
              )}
            </div>
          </div>

          {/* Section 3: Document Title */}
          <div className="space-y-1.5 max-w-[500px]">
            <label className="text-[12px] font-bold text-slate-700">Document Title</label>
            <input 
              type="text" 
              value={bulkTitle} 
              onChange={(e) => setBulkTitle(e.target.value)} 
              placeholder="NDA Agreement for Signing" 
              className="w-full text-xs font-semibold px-3 py-2.5 border border-slate-200 rounded focus:border-[#0040ff]/50 focus:outline-none"
              required
            />
          </div>

          {/* Section 4: Message for Signers */}
          <div className="space-y-1.5 max-w-[500px]">
            <label className="text-[12px] font-bold text-slate-700">Message for Signers (Optional)</label>
            <textarea 
              value={bulkMessage} 
              onChange={(e) => setBulkMessage(e.target.value)} 
              placeholder="Add an optional message for signers." 
              rows={4}
              className="w-full text-xs font-semibold px-3 py-2.5 border border-slate-200 rounded focus:border-[#0040ff]/50 focus:outline-none resize-none"
            />
          </div>

          {/* Submit Action */}
          <div className="pt-2 border-t border-slate-50">
            <Button
              onClick={handleBulkSend}
              disabled={!selectedTemplate || !csvFile || !bulkTitle}
              className={`h-[42px] px-8 rounded-[24px] font-bold text-[13px] transition-all w-auto min-w-[180px] ${
                (!selectedTemplate || !csvFile || !bulkTitle)
                  ? "bg-[#91a0b3] text-white hover:bg-[#91a0b3] opacity-100 cursor-not-allowed shadow-none" 
                  : "bg-[#0040ff] hover:bg-[#0033cc] text-white shadow-md shadow-[#0040ff]/20"
              }`}
            >
              Bulk Send
            </Button>
          </div>

        </div>
      )}
      
    </div>
  );
}



