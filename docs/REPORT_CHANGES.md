# What to update in the project report

The website goes beyond the current report, and a few statements in the report and slides do not match each other. An examiner may ask about these.

## Statements that conflict today

| Where | It says | What the project does now |
| --- | --- | --- |
| Report 6.4 | Custom CNN with 3 convolution layers, no transfer learning | MobileNetV2 with transfer learning, listed under Future Scope in the report |
| Slide "System Architecture" | tkinter desktop app, ResNet-50, `best_model.pt` | React website and Android app, MobileNetV2, `leaf_model.keras` |
| Figure 1 | Microsoft Azure | Vercel and Render |
| Figures 4 and 7 | Classes such as "Nematode" and "Pest" | These are not among the 38 PlantVillage classes. Replace with new screenshots |
| Certificate page | "Self-Evolving Autonomous AI Agent Framework with Hybrid Intelligence..." | Left over from another project. Remove it |
| Cover and certificate | Eram Iqbal's USN is 1GC23CS123 in one place and 1GC23CS029 in others | Use the correct one everywhere |
| Page headers and footers | "CMRU", "SOET", "2025-2026" | Ghousia College of Engineering, 2026-2027 |
| Slide "Problem Area" | 40% lost to diseases | FAO says up to 40% lost to pests and diseases together |
| Report 7.1 | Apple scab, 88%, Moderate | By the report's own rule, 85% or more is Severe |

## Limitations and future scope that are now done

Live camera, transfer learning, database and history, REST API, Grad-CAM style heat maps, mobile app, weather-based risk, Hindi and Kannada menus.

## Severity: be ready for this question

The report grades severity from the model's confidence. Confidence says how sure the model is, not how damaged the leaf is. The site keeps your rule and also shows the discoloured leaf area measured with OpenCV. If your guide agrees, you can base severity on that area instead.

## IoT

The phone camera is the sensor. No ESP32 or external sensor is included, so do not claim one. Ask your guide whether the original "IoT-Based" title can stay.
