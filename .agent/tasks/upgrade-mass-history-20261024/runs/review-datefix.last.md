**FAIL — chưa được promote.** Đã ghi [Review](/Users/khoado/Documents/ChatGPT/IoT_MyPet/.agent/tasks/upgrade-mass-history-20261024/REVIEW_UI_DATEFIX.md) và [evidence](/Users/khoado/Documents/ChatGPT/IoT_MyPet/.agent/tasks/upgrade-mass-history-20261024/REVIEW_UI_DATEFIX_EVIDENCE.json). Manifest 7/7 khớp; candidate đúng SHA, 144 node.

- **P2, blocking:** Placeholder che mất `sensor_fault` khi level=null và state hợp lệ khi thiếu metadata.
- **P3, thông tin:** Timer 30 giây cũ xóa active; default nửa đêm sau đó có thể ghi đè ngày lưu. Guard đúng khi active=true. Picker passthrough chỉ lưu ngày, **không chạy query**.

