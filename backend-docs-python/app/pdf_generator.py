from datetime import date, datetime, timedelta, timezone
from html import escape
from io import BytesIO
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

BRT = timezone(timedelta(hours=-3))

VITAL_SIGN_LABELS = {
    "pressao_arterial": "Pressão Arterial",
    "pa": "Pressão Arterial",
    "frequencia_cardiaca": "Frequência Cardíaca (bpm)",
    "fc": "Frequência Cardíaca (bpm)",
    "saturacao_o2": "Saturação de O₂ (%)",
    "spo2": "Saturação de O₂ (%)",
    "temperatura": "Temperatura (°C)",
    "frequencia_respiratoria": "Frequência Respiratória (irpm)",
    "fr": "Frequência Respiratória (irpm)",
    "glicemia": "Glicemia Capilar (mg/dL)",
}


def _fmt_datetime(value: Any) -> str:
    if isinstance(value, datetime):
        dt = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(BRT).strftime("%d/%m/%Y %H:%M (BRT)")
    if isinstance(value, str) and value.strip():
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
            return dt.astimezone(BRT).strftime("%d/%m/%Y %H:%M (BRT)")
        except ValueError:
            return value
    return "—"


def _fmt_date(value: Any) -> str:
    if isinstance(value, datetime):
        return value.strftime("%d/%m/%Y")
    if isinstance(value, date):
        return value.strftime("%d/%m/%Y")
    if isinstance(value, str) and value.strip():
        try:
            return date.fromisoformat(value[:10]).strftime("%d/%m/%Y")
        except ValueError:
            return value
    return "—"


def _glasgow_label(score: Any) -> str:
    try:
        n = int(score)
    except (TypeError, ValueError):
        return "—"
    if n <= 8:
        return f"{n} / 15 — Grave"
    if n <= 12:
        return f"{n} / 15 — Moderado"
    return f"{n} / 15 — Leve"


def _triage_badge_colors(protocolo: str) -> tuple[colors.Color, colors.Color]:
    upper = (protocolo or "").upper()
    if "VERMELHO" in upper or "EMERG" in upper or "IMEDIATO" in upper:
        return colors.HexColor("#DC2626"), colors.white
    if "LARANJA" in upper:
        return colors.HexColor("#EA580C"), colors.white
    if "AMARELO" in upper or "URGENTE" in upper:
        return colors.HexColor("#EAB308"), colors.HexColor("#1F2937")
    if "VERDE" in upper or "LEVE" in upper:
        return colors.HexColor("#16A34A"), colors.white
    if "AZUL" in upper:
        return colors.HexColor("#2563EB"), colors.white
    if "PRETO" in upper:
        return colors.HexColor("#111827"), colors.white
    return colors.HexColor("#0F4C81"), colors.white


class FichaPdfGenerator:
    """
    [SUBSISTEMA 2 DO FACADE PATTERN — Renderização de PDF (ReportLab)]
    - O que faz: Recebe o dicionário consolidado do atendimento e gera os bytes do PDF A4 em memória (`BytesIO`).
    - Encapsulado por: `FichaAtendimentoFacade.gerar_ficha_pdf()` em `app/facade.py`
      (nunca precisa ser instanciado diretamente pelas rotas HTTP em `main.py`).
    """

    def generate(self, data: dict[str, Any]) -> bytes:
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=16 * mm,
            rightMargin=16 * mm,
            topMargin=14 * mm,
            bottomMargin=16 * mm,
            title=f"Ficha de Atendimento - {data.get('pessoa_nome', 'Paciente')}",
            author="MedicalField Emergency EHR",
        )

        styles = getSampleStyleSheet()
        navy = colors.HexColor("#0F2C59")
        slate = colors.HexColor("#334155")
        muted = colors.HexColor("#64748B")
        border = colors.HexColor("#CBD5E1")
        light_bg = colors.HexColor("#F8FAFC")

        title_style = ParagraphStyle(
            "MFTitle",
            parent=styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=15,
            leading=19,
            textColor=colors.white,
            spaceAfter=2,
        )
        subtitle_style = ParagraphStyle(
            "MFSubtitle",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=12,
            textColor=colors.HexColor("#DBEAFE"),
        )
        section_style = ParagraphStyle(
            "MFSection",
            parent=styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=14,
            textColor=navy,
            spaceBefore=10,
            spaceAfter=4,
        )
        cell_label_style = ParagraphStyle(
            "MFCellLabel",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=muted,
        )
        cell_value_style = ParagraphStyle(
            "MFCellValue",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=13,
            textColor=slate,
        )
        footer_style = ParagraphStyle(
            "MFFooter",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=7.5,
            leading=10,
            textColor=muted,
        )

        elements: list[Any] = []
        full_width = A4[0] - 32 * mm

        # 1. Cabeçalho Institucional
        header_left = [
            Paragraph("MEDICALFIELD — PRONTUÁRIO DE EMERGÊNCIA", title_style),
            Paragraph(
                "Ficha Oficial de Atendimento Pré-Hospitalar / Emergência (Offline-First)",
                subtitle_style,
            ),
        ]
        header_right = [
            Paragraph(
                f"<b>Atendimento:</b><br/>{escape(str(data.get('atendimento_id', '—')))}",
                subtitle_style,
            ),
            Paragraph(
                f"<b>Data/Hora:</b> {_fmt_datetime(data.get('data_atendimento'))}",
                subtitle_style,
            ),
        ]
        header_table = Table(
            [[header_left, header_right]],
            colWidths=[full_width * 0.62, full_width * 0.38],
        )
        header_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), navy),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 10),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
                ]
            )
        )
        elements.append(header_table)
        elements.append(Spacer(1, 6))

        # 2. Faixa de Triagem & Glasgow
        protocolo = str(data.get("protocolo_triagem") or "Não informado")
        badge_bg, badge_fg = _triage_badge_colors(protocolo)
        badge_text_style = ParagraphStyle(
            "MFBAdge",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=13,
            textColor=badge_fg,
        )
        glasgow_style = ParagraphStyle(
            "MFGlasgow",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=13,
            textColor=navy,
        )
        triage_table = Table(
            [
                [
                    Paragraph(f"TRIAGEM: {escape(protocolo)}", badge_text_style),
                    Paragraph(
                        f"ESCALA DE GLASGOW: {escape(_glasgow_label(data.get('escala_glasgow')))}",
                        glasgow_style,
                    ),
                ]
            ],
            colWidths=[full_width * 0.60, full_width * 0.40],
        )
        triage_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, 0), badge_bg),
                    ("BACKGROUND", (1, 0), (1, 0), colors.HexColor("#EFF6FF")),
                    ("BOX", (0, 0), (-1, -1), 0.75, border),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 8),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ]
            )
        )
        elements.append(triage_table)

        # 3. Dados do Paciente
        elements.append(Paragraph("1. IDENTIFICAÇÃO DO PACIENTE", section_style))
        patient_rows = [
            [
                Paragraph("NOME COMPLETO", cell_label_style),
                Paragraph("CPF", cell_label_style),
                Paragraph("DATA DE NASCIMENTO", cell_label_style),
            ],
            [
                Paragraph(escape(str(data.get("pessoa_nome") or "—")), cell_value_style),
                Paragraph(escape(str(data.get("pessoa_cpf") or "—")), cell_value_style),
                Paragraph(_fmt_date(data.get("pessoa_data_nascimento")), cell_value_style),
            ],
            [
                Paragraph("E-MAIL DE CONTATO", cell_label_style),
                Paragraph("TELEFONE", cell_label_style),
                Paragraph("TIPO SANGUÍNEO", cell_label_style),
            ],
            [
                Paragraph(escape(str(data.get("pessoa_email") or "Não informado")), cell_value_style),
                Paragraph(escape(str(data.get("pessoa_telefone") or "Não informado")), cell_value_style),
                Paragraph(
                    f"<b>{escape(str(data.get('tipo_sanguineo') or 'Não informado'))}</b>",
                    cell_value_style,
                ),
            ],
        ]
        patient_table = Table(
            patient_rows,
            colWidths=[full_width * 0.46, full_width * 0.27, full_width * 0.27],
        )
        patient_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), light_bg),
                    ("BACKGROUND", (0, 2), (-1, 2), light_bg),
                    ("GRID", (0, 0), (-1, -1), 0.5, border),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(patient_table)

        # 4. Prontuário Clínico (Alergias e Histórico)
        elements.append(Paragraph("2. PRONTUÁRIO E ANTECEDENTES CLÍNICOS", section_style))
        alergias = str(data.get("alergias") or "Nenhuma alergia registrada.")
        historico = str(data.get("historico_clinico") or "Sem histórico clínico prévio registrado.")
        prontuario_table = Table(
            [
                [Paragraph("ALERGIAS CONHECIDAS", cell_label_style), Paragraph(escape(alergias), cell_value_style)],
                [Paragraph("HISTÓRICO CLÍNICO", cell_label_style), Paragraph(escape(historico), cell_value_style)],
            ],
            colWidths=[full_width * 0.28, full_width * 0.72],
        )
        prontuario_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#FEF2F2")),
                    ("GRID", (0, 0), (-1, -1), 0.5, border),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(prontuario_table)

        # 5. Sinais Vitais
        elements.append(Paragraph("3. SINAIS VITAIS REGISTRADOS", section_style))
        sinais = data.get("sinais_vitais")
        if isinstance(sinais, dict) and len(sinais) > 0:
            vital_rows = [
                [
                    Paragraph("PARÂMETRO", cell_label_style),
                    Paragraph("VALOR AFERIDO", cell_label_style),
                ]
            ]
            for key, val in sinais.items():
                label = VITAL_SIGN_LABELS.get(str(key).lower(), str(key).replace("_", " ").title())
                vital_rows.append(
                    [
                        Paragraph(escape(label), cell_value_style),
                        Paragraph(f"<b>{escape(str(val))}</b>", cell_value_style),
                    ]
                )
            vital_table = Table(vital_rows, colWidths=[full_width * 0.55, full_width * 0.45])
            vital_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), light_bg),
                        ("GRID", (0, 0), (-1, -1), 0.5, border),
                        ("LEFTPADDING", (0, 0), (-1, -1), 7),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            elements.append(vital_table)
        else:
            elements.append(Paragraph("Nenhum sinal vital registrado neste atendimento.", cell_value_style))

        # 6. Medicamentos Administrados
        elements.append(Paragraph("4. MEDICAMENTOS ADMINISTRADOS", section_style))
        meds = data.get("medicamentos_aplicados")
        if isinstance(meds, list) and len(meds) > 0:
            med_rows = [
                [
                    Paragraph("MEDICAMENTO", cell_label_style),
                    Paragraph("DOSAGEM / VIA", cell_label_style),
                    Paragraph("OBSERVAÇÃO / HORÁRIO", cell_label_style),
                ]
            ]
            for item in meds:
                if isinstance(item, dict):
                    nome = item.get("nome") or item.get("medicamento") or "Medicamento"
                    dosagem = item.get("dosagem") or item.get("dosagem_padrao") or item.get("dose") or "—"
                    obs = item.get("observacao") or item.get("horario") or item.get("via") or "—"
                else:
                    nome, dosagem, obs = str(item), "—", "—"
                med_rows.append(
                    [
                        Paragraph(escape(str(nome)), cell_value_style),
                        Paragraph(escape(str(dosagem)), cell_value_style),
                        Paragraph(escape(str(obs)), cell_value_style),
                    ]
                )
            med_table = Table(
                med_rows,
                colWidths=[full_width * 0.42, full_width * 0.30, full_width * 0.28],
            )
            med_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), light_bg),
                        ("GRID", (0, 0), (-1, -1), 0.5, border),
                        ("LEFTPADDING", (0, 0), (-1, -1), 7),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            elements.append(med_table)
        else:
            elements.append(Paragraph("Nenhum medicamento administrado neste atendimento.", cell_value_style))

        # 7. Observações e Conduta
        elements.append(Paragraph("5. OBSERVAÇÕES E CONDUTA CLÍNICA", section_style))
        obs_text = str(data.get("observacoes") or "Sem observações adicionais registradas.")
        obs_table = Table([[Paragraph(escape(obs_text).replace("\n", "<br/>"), cell_value_style)]], colWidths=[full_width])
        obs_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), light_bg),
                    ("BOX", (0, 0), (-1, -1), 0.5, border),
                    ("LEFTPADDING", (0, 0), (-1, -1), 8),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(obs_table)

        # 8. Profissional Responsável & Rodapé LGPD
        elements.append(Paragraph("6. PROFISSIONAL RESPONSÁVEL", section_style))
        prof_table = Table(
            [
                [
                    Paragraph("PROFISSIONAL", cell_label_style),
                    Paragraph("REGISTRO (CRM/COREN/ID)", cell_label_style),
                    Paragraph("CARGO / FUNÇÃO", cell_label_style),
                ],
                [
                    Paragraph(escape(str(data.get("profissional_nome") or "—")), cell_value_style),
                    Paragraph(f"<b>{escape(str(data.get('profissional_registro') or '—'))}</b>", cell_value_style),
                    Paragraph(escape(str(data.get("profissional_cargo") or "—")), cell_value_style),
                ],
            ],
            colWidths=[full_width * 0.44, full_width * 0.28, full_width * 0.28],
        )
        prof_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), light_bg),
                    ("GRID", (0, 0), (-1, -1), 0.5, border),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(prof_table)
        elements.append(Spacer(1, 10))

        emitted_at = datetime.now(BRT).strftime("%d/%m/%Y %H:%M:%S (BRT)")
        elements.append(
            Paragraph(
                f"Documento gerado eletronicamente pelo sistema MedicalField em {emitted_at}. "
                f"Acesso e emissão rastreados para conformidade LGPD (Prontuário: {escape(str(data.get('prontuario_id', '—')))}).",
                footer_style,
            )
        )

        doc.build(elements)
        return buffer.getvalue()
