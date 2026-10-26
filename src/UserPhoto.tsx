import React, { useState } from "react";
import { Upload, Trash2 } from "lucide-react";

export function UserPhoto({ value, name, onChange, onBusy }: any) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <div className="user-photo-field">
      <span className="avatar user-photo-preview">
        {value ? (
          <img src={value} alt="Foto selecionada" />
        ) : (
          name.slice(0, 2).toUpperCase()
        )}
      </span>
      <div>
        <label className="photo-upload">
          <Upload size={16} />{" "}
          {loading ? "Preparando foto…" : "Selecionar foto"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={loading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setError("");
              if (
                !["image/png", "image/jpeg", "image/webp"].includes(
                  file.type,
                ) ||
                file.size > 5 * 1024 * 1024
              ) {
                setError("Selecione uma imagem PNG, JPEG ou WebP de até 5 MB.");
                return;
              }
              setLoading(true);
              onBusy(true);
              try {
                const source = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result));
                  reader.onerror = () => reject(Error("Falha ao ler a foto."));
                  reader.readAsDataURL(file);
                });
                const image = new Image();
                image.src = source;
                await image.decode();
                const side = Math.min(image.naturalWidth, image.naturalHeight);
                if (!side) throw Error();
                const canvas = document.createElement("canvas");
                canvas.width = 256;
                canvas.height = 256;
                const ctx = canvas.getContext("2d");
                if (!ctx) throw Error();
                ctx.fillStyle = "#fff";
                ctx.fillRect(0, 0, 256, 256);
                ctx.drawImage(
                  image,
                  (image.naturalWidth - side) / 2,
                  (image.naturalHeight - side) / 2,
                  side,
                  side,
                  0,
                  0,
                  256,
                  256,
                );
                onChange(canvas.toDataURL("image/jpeg", 0.85));
              } catch {
                setError(
                  "Não foi possível abrir essa imagem. Selecione outra foto.",
                );
              } finally {
                setLoading(false);
                onBusy(false);
              }
            }}
          />
        </label>
        {value && (
          <button
            type="button"
            className="secondary"
            disabled={loading}
            onClick={() => onChange("")}
          >
            <Trash2 size={15} /> Remover foto
          </button>
        )}
        <p className="form-help">
          PNG, JPEG ou WebP, até 5 MB. A foto fica salva neste computador.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
