# SPDX-License-Identifier: MPL-2.0
"""Optional end-to-end tests. Run from the repository root with Playwright."""
import json
import os
from pathlib import Path
from threading import Thread
from unittest.mock import patch

from playwright.sync_api import sync_playwright

import launch


def nested_worlds(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#nestedOpen")
    assert "480 food" in page.inner_text("#hTotals")
    page.click("#hShock")
    assert "462 food" in page.inner_text("#hTotals")
    assert "10 vs 40 baseline" in page.inner_text("#hLinks")
    page.get_by_role("button",name="Go to first difference").click()
    assert page.input_value("#hStep")=="16"
    page.locator("#hTime").press("End")
    page.get_by_role("button",name="Open South island",exact=True).click()
    assert "222 food" in page.inner_text("#hTotals")
    page.get_by_role("button",name="Open Cove",exact=True).click()
    assert "102 food" in page.inner_text("#hDrill")
    page.locator("#hTime").press("Home")
    assert page.input_value("#hStep")=="1"
    page.locator("#hTime").press("End")
    page.select_option("#hInstance","northPlant")
    page.fill('[data-setting="pump"]',"8")
    page.click("#hControls button")
    assert "444 food" in page.inner_text("#hTotals")
    with page.expect_download() as saved:
        page.click("#hExport")
    page.click("#hReset")
    assert "480 food" in page.inner_text("#hTotals")
    page.set_input_files("#hFile",saved.value.path())
    page.wait_for_selector("#hTotals:has-text('444 food')")
    page.click("#hGraph")
    page.click("#gRun")
    assert page.locator(".gNode").count()==12
    page.click("#close")
    page.click("#nestedOpen")
    page.click("#hDemo")
    page.click("#hBuild summary")
    page.select_option("#hParent","south")
    page.select_option("#hModule","village@1.0.0")
    page.fill("#hId","WestFarm")
    page.click("#hPlace")
    assert "WestFarm" in page.inner_text("#hPath")
    page.select_option("#hTo","WestFarm.intake")
    page.click("#hWire")
    assert "WestFarm.intake" in page.inner_text("#hLinks")
    page.set_viewport_size({"width":390,"height":844})
    assert page.locator("#modal").evaluate("m=>m.scrollWidth<=m.clientWidth+1")
    page.set_viewport_size({"width":1440,"height":1080})
    page.click("#close")


def modules(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#modulesOpen")
    assert "water 260" in page.inner_text("#modResult")
    page.fill("#mod_pump","5")
    page.fill("#mod__release","1.1.0")
    page.click("#modRun")
    assert "water 120" in page.inner_text("#modResult")
    with page.expect_download() as saved:
        page.click("#modSave")
    page.set_input_files("#modFile",saved.value.path())
    page.wait_for_selector("#modList:has-text('1.1.0')")
    page.click("#modOpen")
    page.click("#gRun")
    assert "water  120" in page.locator('[data-id="tank"]').text_content()
    page.click("#close")
    page.click("#modulesOpen")
    page.click("#modPack")
    assert page.input_value("#mod_rule2")=="5"
    page.click("#close")


def timelines(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#timelineOpen")
    assert "+17" in page.inner_text("#tCards")
    page.click("#historyOpen")
    assert "+3.20%" in page.inner_text("#historyResult")
    page.select_option("#historyMode","vsGreedy")
    assert "+8.44%" in page.inner_text("#historyResult")
    page.select_option("#historyMode","vsPoint")
    page.select_option("#historyRate",".025")
    assert "-2.65%" in page.inner_text("#historyResult")
    with page.expect_download() as evidence:
        page.click("#historyExport")
    assert len(json.loads(evidence.value.path().read_text())["reports"])==4
    page.click("#historyBack")
    page.click("#pilotPanel summary")
    page.click("#pilotLocal")
    assert "Fixed choices" in page.inner_text("#pilotResult")
    assert not page.is_visible("#pilotAI")
    page.click("#pilotPanel summary")
    page.click("#fPanel summary")
    page.select_option("#fInput","lake.water")
    page.click("#fRun")
    assert "81 distinct starts" in page.inner_text("#fResult")
    page.click("#fPanel summary")
    page.click("#sPanel summary")
    page.select_option("#sMetric","town.water")
    page.fill("#sLimit","75")
    page.click("#sRun")
    assert "farm.fruit" in page.inner_text("#sResult")
    page.click("#sPanel summary")
    page.select_option("#tPick","1")
    page.click("#tExplain")
    assert "+6.33" in page.inner_text("#tDrivers")
    assert "8 combinations" in page.inner_text("#tDrivers")
    with page.expect_download() as ranking:
        page.get_by_role("button",name="Export ranking",exact=True).click()
    assert json.loads(ranking.value.path().read_text())["analysis"]["jointEffect"]==6
    page.click("#tJump")
    assert "SHARED HISTORY" in page.inner_text("#tStep")
    assert "still share" in page.inner_text("#tDrivers")
    page.select_option("#tPick","0")
    assert not page.inner_text("#tDrivers")
    assert len(set(page.locator("#tCards strong").all_inner_texts())) == 1
    page.click("#tEnd")
    page.click("#tAdd")
    page.fill("#tName","Less water")
    page.get_by_label("New value 1",exact=True).fill("2")
    assert not page.is_visible("#tCards")
    page.click("#tRun")
    assert page.locator("#tCards strong").count()==4
    with page.expect_download() as saved:
        page.click("#tSave")
    page.click("#tDemo")
    page.set_input_files("#tFile",saved.value.path())
    page.wait_for_selector("#tCards:has-text('Less water')")
    page.select_option("#tMetric","town.water")
    assert page.locator("#tCards strong").first.inner_text()=="80"
    page.set_viewport_size({"width":390,"height":844})
    assert page.locator("#modal").evaluate("m=>m.scrollWidth<=m.clientWidth+1")
    page.set_viewport_size({"width":1440,"height":1080})
    page.click("#tBack")
    page.click("#gSupply")
    page.click("#gRun")
    page.locator("#gTime").press("ArrowLeft")
    page.click("#gFork")
    assert page.input_value("#tFork")=="23"
    page.click("#close")
    page.click("#graphOpen")
    page.click("#gWater")
    page.click("#close")


def graph_editor(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#graphOpen")
    page.click("#gRun")
    page.click("#fitPanel summary")
    page.select_option("#fitMetric","town.water")
    page.fill("#fitData","6,12,18,24,30,36")
    page.click("#fitRun")
    assert "Fitted amount 6" in page.inner_text("#fitResult"),page.inner_text("#fitResult")
    page.click("#fitPanel summary")
    page.click("#longPanel summary")
    page.click("#longStart")
    with page.expect_download() as saved:
        page.get_by_role("button",name="Save checkpoint",exact=True).click()
    page.set_input_files("#longFile",saved.value.path())
    page.get_by_text("Step 2000",exact=False).first.wait_for()
    page.click("#longPanel summary")
    assert "fruit  24" in page.locator('[data-id="farm"]').text_content()
    assert "120 → 0" in page.inner_text("#gHistory")
    page.locator("#gTime").press("Home")
    assert "Opening" in page.inner_text("#gTick")
    assert "120 → 120" in page.inner_text("#gHistory")
    page.set_viewport_size({"width":390,"height":844})
    assert page.locator("#modal").evaluate("m => m.scrollWidth <= m.clientWidth + 1")
    page.set_viewport_size({"width":1440,"height":1080})
    page.click("#gSupply")
    page.click("#gCompare")
    assert "0.46" in page.inner_text("#gResults")
    assert "0.29" in page.inner_text("#gResults")
    page.locator("#gTime").press("Home")
    page.locator("#gTime").press("ArrowRight")
    page.locator("#gTime").press("ArrowRight")
    assert "Requested 9" in page.inner_text("#gDecisions")
    page.get_by_role("button",name="Edit rule 1",exact=True).click()
    page.fill("#gMemory","100")
    page.get_by_role("button",name="Save rule",exact=True).click()
    assert not page.inner_text("#gResults")
    page.click("#gCompare")
    assert "6.00" == page.locator("#gResults tr").nth(1).locator("td").last.inner_text()
    page.click("#gBursts")
    page.click("#gCompare")
    assert "4.38" in page.inner_text("#gResults")
    page.click("#gReach")
    page.click("#gRun")
    assert "members  44" in page.locator('[data-id="community"]').text_content()
    page.click("#gBlank")
    page.click("#gAdd")
    page.click('[data-id="node1"]')
    page.click("#gLink")
    page.click('[data-id="node2"]')
    page.fill("#gAmount", "3")
    page.get_by_role("button",name="Save rule",exact=True).click()
    page.fill("#gSteps","2")
    page.click("#gRun")
    assert "units  6" in page.locator('[data-id="node2"]').text_content()
    node=page.locator('[data-id="node1"]')
    pos=node.bounding_box()
    page.mouse.move(pos["x"]+24,pos["y"]+20)
    page.mouse.down()
    page.mouse.move(pos["x"]+65,pos["y"]+65,steps=5)
    page.mouse.up()
    assert node.bounding_box()["x"] > pos["x"]+25
    with page.expect_download() as saved:
        page.click("#gSave")
    page.click("#gBlank")
    page.set_input_files("#gFile", saved.value.path())
    page.wait_for_selector('[data-id="node2"]')
    page.get_by_role("button",name="Edit rule 1",exact=True).click()
    page.get_by_role("button",name="Delete rule",exact=True).click()
    assert not page.locator(".gRule").count()
    page.click("#gUndo")
    assert page.locator(".gRule").count()==1
    page.click("#gAI")
    assert "2 entities" in page.inner_text("#proposal")
    page.get_by_text("Run preview", exact=True).click()
    page.get_by_text("Pin baseline", exact=True).click()
    page.fill("#message","Move two instead")
    page.click("#copyChat")
    assert "graph-1" in page.input_value("#chatPrompt")
    model=json.loads(saved.value.path().read_text())["config"]
    model["rules"][0]["amount"]=2
    page.fill("#chatJSON",json.dumps({"reply":"Updated","draft":{"assumptions":["Test"],"model":model}}))
    page.click("#pasteChat")
    page.get_by_text("Run preview",exact=True).click()
    assert "node2.units · 6 → 4" in page.inner_text("#proposal")
    page.get_by_text("Replace World graph model",exact=True).click()
    page.click("#gRun")
    assert "units  4" in page.locator('[data-id="node2"]').text_content()
    page.click("#close")
    page.click("#chat")
    page.click("#clearChat")
    page.click("#close")


def financial_network(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#capacityOpen")
    assert "265" in page.inner_text("#capCompare")
    page.fill("#cap_reserve", "0")
    page.click("#capForm button.primary")
    page.get_by_text("Compute clusters", exact=True).click()
    assert "Training" in page.inner_text("#capRead")
    page.get_by_text("Order pipeline", exact=True).click()
    assert "Order intake → Packing" in page.inner_text("#capRead")
    page.click("#capTest")
    assert "+138" in page.inner_text("#capGains")
    page.click("#capAdd")
    page.fill("#capName", "Returns")
    page.fill("#cap_priority", "2")
    page.select_option("#capNext", "1")
    page.click("#capForm button.primary")
    assert "Returns → Packing" in page.inner_text("#capRead")
    with page.expect_download() as run:
        page.click("#capSave")
    page.get_by_text("Repair crews", exact=True).click()
    page.set_input_files("#capFile", run.value.path())
    page.wait_for_selector("#capRead:has-text('Returns')")
    page.select_option("#capSite", "3")
    page.click("#capRemove")
    page.click("#capForm button.primary")
    assert "Returns" not in page.inner_text("#capRead")
    page.click("#close")
    page.click("#economy")
    page.click("#networkOpen")
    page.check("#n_securitize")
    page.check("#n_recovery")
    page.click("#nForm button.primary")
    assert "Dealer margin" in page.inner_text("#nRead")
    assert "Bridge lenders" in page.inner_text("#nRead")
    page.click("#nReset")
    assert "277 of 400" in page.inner_text("#nRead")
    assert "creditor loss" in page.inner_text("#nRead")
    assert "277 vs 400" in page.inner_text("#nMatch")
    page.select_option("#nCompare", "claims")
    assert "0 secondary failures" in page.inner_text("#nDiagnosis")
    assert "277 vs 277" in page.inner_text("#nMatch")
    page.fill("#n_seed", "1")
    page.click("#nForm button.primary")
    assert "0 banks failed" in page.inner_text("#nRead")
    with page.expect_download() as saved:
        page.click("#nSave")
    assert json.loads(saved.value.path().read_text())["config"]["seed"] == 1
    page.click("#nReset")
    page.click("#nBack")


def business_cycles(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#economy")
    page.click("#cyclesOpen")
    assert "recovery confirmed Q19" in page.inner_text("#cStats")
    assert "338 and 305" in page.inner_text("#cStats")
    assert "209 produced" in page.inner_text("#cHeading")
    page.get_by_label("Recovered Q19").click()
    assert "387 produced" in page.inner_text("#cHeading")
    page.select_option("#cFirm", "3")
    page.get_by_text("High spending", exact=True).click()
    assert "No qualifying" in page.inner_text("#cStats")
    page.fill("#c_spending", "85")
    page.click("#cForm button")
    with page.expect_download() as saved:
        page.click("#cSave")
    record = json.loads(saved.value.path().read_text())
    assert record["ends"]["episodes"][0]["low"] == 209
    assert record["journal"] and record["config"]["spending"] == 85
    page.set_viewport_size({"width": 375, "height": 812})
    assert page.evaluate("modal.scrollWidth <= modal.clientWidth")
    page.set_viewport_size({"width": 1440, "height": 1080})
    page.click("#cBack")
    assert page.is_visible("#eSlider")
    page.click("#close")


def economy(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#economy")
    assert "$3,000" in page.inner_text("#eValue")
    page.get_by_label("Inspect Harbour Works").click()
    page.get_by_label("Inspect Payroll").click()
    assert "$7,200" in page.inner_text("#eFlows")
    page.get_by_label("View Harbour Works").click()
    page.get_by_label("Credit limit · zero interest").fill("7200")
    page.click("#eRun")
    assert "$8,400" in page.inner_text("#eValue")
    assert "$7,200" in page.inner_text("#eCredit")
    page.locator("#eSlider").fill("30")
    assert "$4,000" in page.inner_text("#eCredit")
    assert "debt $4,000" in page.inner_text("#eBooks")
    with page.expect_download() as ledger:
        page.click("#eBooksExport")
    data = json.loads(ledger.value.path().read_text())
    assert data["journal"] and data["ends"]["books"]["lender"]["loans"] == 4000
    page.locator("#eSlider").fill("14")
    page.get_by_label("Credit limit · zero interest").fill("0")
    page.get_by_label("Customer invoices · delay in days").fill("0")
    page.click("#eRun")
    page.get_by_label("Zoom out to economy").click()
    assert "$8,400" in page.inner_text("#eValue")
    with page.expect_download() as saved:
        page.click("#eExport")
    assert json.loads(saved.value.path().read_text())["flows"][0]["delay"] == 0
    page.click("#eReset")
    page.set_input_files("#eFile", str(saved.value.path()))
    page.wait_for_selector('#eValue:has-text("8,400")')
    page.set_viewport_size({"width": 375, "height": 812})
    assert page.evaluate("modal.scrollWidth <= modal.clientWidth")
    page.set_viewport_size({"width": 1440, "height": 1080})
    page.click("#close")


def chat_workspaces(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#chat")
    page.click("#reachDemo")
    assert "6,485 → 3,906 (-2,579)" in page.inner_text("#proposal")
    assert "TikTok removed" in page.inner_text("#proposal")
    page.set_viewport_size({"width": 375, "height": 812})
    assert page.evaluate("modal.scrollWidth <= modal.clientWidth")
    page.set_viewport_size({"width": 1440, "height": 1080})
    with page.expect_download() as saved:
        page.get_by_text("Save comparison", exact=True).click()
    pair = json.loads(saved.value.path().read_text())
    assert pair["comparison"]["delta"] == -2579
    page.get_by_text("Replace Social reach model", exact=True).click()
    page.click("#run")
    assert page.evaluate("report.reached") == 3906
    page.click("#chat")
    page.click("#copyWorkspace")
    page.get_by_text("Run preview", exact=True).click()
    assert "3,906 reached" in page.inner_text("#proposal")
    page.click("#clearChat")
    page.click("#close")
    page.click("#expert")
    page.click("#chat")
    page.click("#copyWorkspace")
    page.get_by_text("Run preview", exact=True).click()
    assert page.evaluate("conversation.draft.model.metric === m.metric")
    page.click("#clearChat")
    page.click("#close")
    for tab, target, example, metric, expected in [
        ("guided", "Connected world", "dispatch", "delivered", 800),
        ("popButton", "People", "commuters", "served", 129436),
    ]:
        page.click("#" + tab)
        page.click("#chat")
        page.click("#copyWorkspace")
        page.get_by_text("Run preview", exact=True).click()
        page.get_by_text("Pin baseline", exact=True).click()
        page.fill("#message", "Use different settings")
        page.click("#copyChat")
        assert '"baseline":{' in page.input_value("#chatPrompt")
        model = json.loads(Path("examples/" + example + ".json").read_text())
        page.fill("#chatJSON", json.dumps({"reply":"Ready","draft":{"assumptions":["Demo"],"model":model}}))
        page.click("#pasteChat")
        page.get_by_text("Run preview", exact=True).click()
        assert page.evaluate("conversation.result." + metric) == expected
        page.get_by_text("Replace " + target + " model", exact=True).click()
        page.click("#run")
        assert page.evaluate("report.ends." + metric) == expected
        page.click("#chat")
        page.click("#clearChat")
        page.click("#close")


def offline(page):
    page.goto(Path(__file__).with_name("SimStack.html").resolve().as_uri())
    page.click("#chat")
    page.click("#demoChat")
    page.locator("#proposal").get_by_text("Run preview").click()
    assert "17 min average wait" in page.inner_text("#proposal")
    page.fill("#message","Add a server")
    page.click("#copyChat")
    assert '"meanWait":17' in page.input_value("#chatPrompt")
    page.fill("#chatJSON",json.dumps({"reply":"Added","draft":{"assumptions":["Three servers"],
        "model":{"version":"queue-1","servers":3,"batches":[[0,30,2,5],[30,10,0,4]]}}}))
    page.click("#pasteChat")
    page.wait_for_selector('#proposal:has-text("3 servers")')
    assert "17 min average wait" not in page.inner_text("#proposal")
    page.click("#clearChat")
    page.click("#close")
    page.click("#experiment")
    page.click("#sweep")
    assert "24 combinations" in page.inner_text("#labOut")
    with page.expect_download() as saved_experiment:
        page.get_by_text("Export results", exact=True).click()
    checked = json.loads(saved_experiment.value.path().read_text())
    assert checked["check"]["selected"]["point"] == {"staff": 3, "price": 55}
    page.get_by_text("Review model", exact=True).click()
    page.get_by_text("Load selected into Advanced", exact=True).click()
    page.click("#experiment")
    assert page.input_value("#modelPick") == "current"
    page.click("#sweep")
    assert "3 combinations" in page.inner_text("#labOut")
    page.click("#close")
    page.click("#describe")
    page.fill("#idea", "Budget for the next year")
    page.click("#promptCopy")
    assert "Budget for the next year" in page.input_value("#promptBox textarea")
    page.fill("#rawDraft", "{}")
    page.click("#reviewDraft")
    assert "assumptions" in page.inner_text("#draftStatus")
    page.click("#sampleDraft")
    page.get_by_text("Load into Advanced").click()
    assert page.is_hidden("#result")
    page.click("#run")
    assert page.evaluate("report.config.metric") == "cash"
    page.click("#guided")
    page.click("#popButton")
    page.click("#run")
    assert page.evaluate("report.ends.served") == 129436
    page.fill("#personIndex", "27")
    page.press("#personIndex", "Tab")
    assert page.evaluate("report.person.id") == 26
    page.locator("#round").fill("1")
    assert "no previous choice" in page.inner_text("#reason")
    with page.expect_download() as saved_population:
        page.click("#popSave")
    page.click("#newOption")
    page.set_input_files("#popFile", saved_population.value.path())
    page.wait_for_function('document.querySelectorAll(".option").length===3')
    page.click("#guided")
    tip = page.get_by_role("button", name="Help: Routing", exact=True)
    tip.focus()
    assert page.locator(".bubble:visible").count() == 1
    tip.press("Escape")
    assert page.locator(".bubble:visible").count() == 0
    page.click("#templates")
    page.get_by_text("Warehouse outage", exact=True).click()
    page.click("#compare")
    assert "Difference: +240" in page.inner_text("#comparison")
    page.locator("#scrub").fill("3")
    assert "no open exit" in page.inner_text("#explanation")
    assert page.evaluate("report.ends.delivered") == 800
    with page.expect_download() as saved:
        page.click("#export")
    page.select_option("#policy", "fixed")
    page.click("#run")
    assert page.evaluate("report.ends.delivered") == 560
    page.set_input_files("#worldFile", saved.value.path())
    page.wait_for_function('document.querySelector("#policy").value === "adaptive"')
    page.click("#run")
    assert page.evaluate("report.ends.delivered") == 800
    page.click("#templates")
    page.get_by_text("Supply chain disruption", exact=True).click()
    page.click("#run")
    assert page.evaluate("report.ends.delivered") == 1080
    page.locator("#scrub").fill("4")
    assert page.inner_text("#card-n0 .amount") == "130"
    assert page.locator("#edges [stroke-dasharray]").count() == 1
    page.locator("#links button").first.click()
    page.fill("#field-length", "0")
    page.click("form button.primary")
    page.click("#run")
    assert page.evaluate("report.ends.delivered") == 1200
    assert "120" in page.inner_text("#delta")
    with page.expect_download() as saved_world:
        page.click("#saveWorld")
    page.evaluate("window.scrollTo(0,0)")
    page.drag_and_drop("#pieces [aria-label='Add Route']", "#map")
    page.fill("#field-label", "Backup")
    page.click("form button.primary")
    page.click("#wire")
    page.select_option("#field-to", label="Backup")
    page.click("form button.primary")
    page.wait_for_function('document.querySelectorAll("#edges path").length===5')
    page.set_input_files("#worldFile", saved_world.value.path())
    page.wait_for_function('document.querySelectorAll("#edges path").length===4')
    for width in [320, 390, 768, 1050, 1440]:
        page.set_viewport_size({"width": width, "height": 850})
        page.click("#run")
        assert page.evaluate("document.documentElement.scrollWidth") == width, width
    page.click("#convert")
    page.get_by_text("Open copy", exact=True).click()
    page.click("#run")
    assert page.evaluate("report.ends.delivered") == 1200
    page.click("#guided")
    for i in range(3):
        page.click("#templates")
        page.locator("#body button").nth(i).click()
        page.click("#run")
        assert page.evaluate("report.history.length === world.steps + 1")
    page.click("#expert")
    for index in range(6):
        page.click("#templates")
        page.locator("#body button").nth(index).click()
        page.click("#run")
        assert page.is_visible("#generalReport")
        assert page.evaluate("report.path.length === report.config.steps + 1")
        assert page.evaluate("report.path.every(p => p.low <= p.high)")
    page.evaluate("window.scrollTo(0,0)")
    page.drag_and_drop("#palette button:nth-child(2)", "#board")
    page.get_by_label("Formula 1").fill("2 * tick")
    page.click("#run")
    assert page.evaluate("report.ends.value") == 420
    with page.expect_download() as saved:
        page.click("#storeModel")
    page.get_by_label("Formula 1").fill("missing")
    page.click("#run")
    assert "Unknown variable" in page.inner_text("#status")
    page.set_input_files("#loadFile", saved.value.path())
    page.wait_for_function('document.querySelector("#status").textContent === ""')
    page.click("#run")
    assert page.evaluate("report.ends.value") == 420
    page.click("#templates")
    page.locator("#body button").first.click()
    for width in [320, 390, 768, 1050, 1440]:
        page.set_viewport_size({"width": width, "height": 850})
        page.click("#run")
        assert page.evaluate("document.documentElement.scrollWidth") == width, width
    page.click("#templates")
    page.get_by_text("Audience · social platforms").click()
    page.click("#run")
    original = page.evaluate("report")
    assert original["reached"] == 6485
    assert sum(original["first"].values()) + original["series"][0] == original["reached"]
    page.click("#run")
    assert page.evaluate("report") == original
    page.evaluate("window.scrollTo(0,0)")
    page.drag_and_drop("#library button:nth-child(4)", "#canvas")
    assert page.locator(".channel").count() == 4
    assert page.is_hidden("#result")
    page.click("#run")
    assert "X" in page.evaluate("report.config.channels")
    assert "previous run" in page.inner_text("#delta")
    page.click('[aria-label="Remove X"]')
    page.click('[aria-label="Adjust Facebook"]')
    page.fill("#weight", "0")
    page.click("#apply")
    page.click("#run")
    assert page.evaluate("report.first.Facebook") == 0
    page.fill("#start", "100")
    page.click("#run")
    assert page.evaluate("report.reached") == 10000
    page.fill("#start", "0")
    page.fill("#discovery", "0")
    page.click("#run")
    assert page.evaluate("report.reached") == 0
    page.click("#clear")
    page.click("#run")
    assert "Add at least" in page.inner_text("#status")
    page.click("#templates")
    page.get_by_text("More audience templates").click()
    page.get_by_text("Product launch", exact=False).first.click()
    assert page.input_value("#people") == "5000"
    page.fill("#people", "0")
    page.click("#run")
    assert page.is_hidden("#result")
    page.fill("#people", "5000")
    for width in [320, 390, 768, 1050, 1440]:
        page.set_viewport_size({"width": width, "height": 850})
        page.click("#run")
        assert page.evaluate("document.documentElement.scrollWidth") == width, width


def local(page):
    with launch.ThreadingHTTPServer(("127.0.0.1", 0), launch.Handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f"http://127.0.0.1:{server.server_port}"
            assert page.request.post(url + "/analyze", data={}).status == 403
            page.goto(url)
            sample = Path("examples/draft.json").read_text()
            assert page.request.post(url + "/chat", data={}).status == 403
            with patch.object(launch, "choose_action", return_value='{"choice":0,"reason":"Keep baseline"}') as choose:
                page.click("#timelineOpen")
                page.click("#pilotPanel summary")
                page.click("#pilotAI summary")
                page.fill("#pilotKey","dummy-key")
                page.click("#pilotRun")
                page.locator("#pilotResult h3").wait_for()
                assert choose.call_count == 2
                assert "dummy-key" not in choose.call_args.args[1]
                assert not page.input_value("#pilotKey")
                assert "Keep baseline" in page.inner_text("#pilotResult")
                page.click("#close")
            with patch.object(launch, "converse", side_effect=[
                '{"reply":"How much cash?"}',
                json.dumps({"reply":"Review these assumptions","draft":json.loads(sample)}),
                '{"reply":"Bad proposal","draft":{}}',
                '{"reply":"Results reviewed"}',
            ]) as chat:
                page.click("#chat")
                page.fill("#chatKey", "dummy-key")
                for message, expected in [("Cash flow", "How much cash?"), ("50000", "Review these assumptions")]:
                    page.fill("#message", message)
                    page.click("#sendChat")
                    page.wait_for_selector(f'#thread:has-text("{expected}")')
                assert "How much cash?" in chat.call_args.args[1]
                page.locator("#proposal").get_by_text("Run preview").click()
                assert "Final cash" in page.inner_text("#proposal")
                page.fill("#message","revise")
                page.click("#sendChat")
                page.wait_for_selector('#feedback:has-text("assumptions")')
                assert "Final cash" in page.inner_text("#proposal")
                page.fill("#message","explain")
                page.click("#sendChat")
                page.wait_for_selector('#thread:has-text("Results reviewed")')
                assert '"mean":' in chat.call_args.args[1]
                assert "dummy-key" not in chat.call_args.args[1]
                with page.expect_download() as saved:
                    page.locator("#proposal").get_by_text("Save model").click()
                assert json.loads(saved.value.path().read_text()) == json.loads(sample)["model"]
                page.click("#close")
                page.click("#chat")
                assert not page.input_value("#chatKey")
                assert "Results reviewed" in page.inner_text("#thread")
                page.click("#undoChat")
                assert "Results reviewed" not in page.inner_text("#thread")
                page.locator("#proposal").get_by_text("Replace Advanced model").click()
                assert page.evaluate("m") == json.loads(sample)["model"]
                page.reload()
            with patch.object(launch, "generate", return_value=sample) as generate:
                page.click("#describe")
                page.fill("#idea", "budget")
                page.fill("#draftKey", "dummy-key")
                page.click("#generateDraft")
                page.wait_for_selector("#review button")
                assert generate.call_count == 1
                assert not page.input_value("#draftKey")
                page.click("#close")
                assert page.is_visible("#world")
            page.click("#run")
            with patch.object(launch, "analyze", return_value="Mock report") as mock:
                page.click("#ai")
                page.fill("#key", "dummy-key")
                page.click("#send")
                page.wait_for_selector("#analysis:text('Mock report')")
                mock.assert_called_once_with("dummy-key", page.evaluate(
                    "({config:report.config, world:report.world, ends:report.ends, final:report.path.at(-1)})"
                ))
            with page.expect_download() as download:
                page.click("#export")
            raw = download.value.path().read_text()
            assert "dummy-key" not in raw
            assert json.loads(raw) == page.evaluate("report")
        finally:
            server.shutdown()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page(viewport={"width": 1440, "height": 1080})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(5000)
        nested_worlds(page)
        modules(page)
        timelines(page)
        graph_editor(page)
        financial_network(page)
        business_cycles(page)
        economy(page)
        chat_workspaces(page)
        offline(page)
        local(page)
        browser.close()
        assert not errors, errors
        print("Offline and local browser checks passed")
