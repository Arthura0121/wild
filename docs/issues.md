# Known issues and current limits

| ID | How to observe it | Current behavior and workaround |
| --- | --- | --- |
| W01 | Walk beside stalls, pots, mast poles or people | Collision covers terrain, structures, palm trunks, stall tables, posts and rooftop jars. Some props and people can overlap the player. Use V or rotate the camera if a prop obscures the view. |
| W02 | Watch the paws during sharp turns or while climbing | Paw contact follows the local slope but the procedural rig can still slide or clip. The cat and hound have joint animation. Smaller wildlife and villagers have simpler movement. |
| W03 | Fly high or travel far beyond the settlement | Level transitions and the edge of distant terrain can be visible. Dunes and river continue, but the detailed settlement is localized. High or Ultra increases view distance. |
| W04 | Watch wildlife after a long trip or return to a hunting spot | The population is bounded. Some distant animals relocate and caught rats eventually return. The simulation pauses with the game. |
| W05 | Use two devices in one private room | Players share a layout and movement. Wildlife, fruit, food and progress are local. A server restart or last-player disconnect removes the room. There is no reconnect or authoritative shared survival yet. |
| W06 | Clear browser data, switch origin or block site storage | Local worlds can disappear or fail to save. Export a JSON backup before clearing data. |
| W07 | Run the game on an older phone or with graphics acceleration disabled | The 3D view requires WebGL 2. Try Low, enable adaptive resolution or use a hardware-accelerated browser. Mobile controls have a smaller feature set than keyboard and mouse. |
| W08 | Enter the river | Cats and hounds paddle at the surface. There is no underwater simulation or boat boarding. Live reflections can soften at the edge of the view. Low, Medium and devices without floating-point render targets use procedural sky reflections. |
| W09 | Follow a steep wall or turn tightly with Miu | The kitten follows recent movement and can cut corners or clip through props. If left far behind, Miu catches up by reappearing near you. |
| W10 | Load a world saved before 0.3 | The existing population is preserved. Start a new world for the new merchant and porter roles. The companion and flight trial are available in existing solo Free Roam worlds. |
| W11 | Time a run or pause during flight | The clock measures simulation time. Pausing stops it and a slow device can extend the real duration. Records are local to one save. |

[Report a problem](https://github.com/Arthura0121/wild/issues) with the browser, device, graphics preset, seed, species, mode and steps to reproduce. Keep private room links and personal information out of reports.
