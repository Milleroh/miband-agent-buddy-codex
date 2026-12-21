#import <Carbon/Carbon.h>
static EventHotKeyRef hotKey;
static NSInteger pendingPage=-1;
static double sentAt;
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
static NSString *file(void){return [NSHomeDirectory() stringByAppendingPathComponent:@"Library/Application Support/io.github.jamesgzm.miband-agent-buddy/desk-display.flag"];}
static NSString *quotaFile(void){return [[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"codex-quota.flag"];}
static NSString *keyFile(void){return [[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"global-hotkey.flag"];}
static BOOL handlerReady;
static BOOL setKey(BOOL enable){
 if(enable==(hotKey!=NULL))return YES;
 if(!enable){
   if(UnregisterEventHotKey(hotKey)!=noErr)return NO;
   hotKey=NULL;return YES;
 }
 EventHotKeyRef ref=NULL;
 if(!handlerReady||RegisterEventHotKey(kVK_ANSI_B,controlKey|optionKey|cmdKey,(EventHotKeyID){'BudY',1},GetApplicationEventTarget(),0,&ref)!=noErr)return NO;
 hotKey=ref;return YES;
}
static BOOL sendPage(NSInteger index){
  if(index<0||index>2)return NO;
  NSData *data=[NSJSONSerialization dataWithJSONObject:@{@"page":@(index),@"at":@((long long)(NSDate.date.timeIntervalSince1970*1000))} options:0 error:nil];
  BOOL written=[data writeToFile:[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"screen-request.json"] atomically:YES];
  if(written){pendingPage=index;sentAt=NSDate.date.timeIntervalSince1970;}
  return written;
}
static void cyclePage(void){
 NSData *data=[NSData dataWithContentsOfFile:[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"screen-preview.json"]];
 NSDictionary *snap=data?[NSJSONSerialization JSONObjectWithData:data options:0 error:nil]:nil;
 if(![snap isKindOfClass:NSDictionary.class]||![snap[@"page"] isKindOfClass:NSNumber.class]||fabs(NSDate.date.timeIntervalSince1970-[snap[@"at"] doubleValue]/1000)>30){NSBeep();return;}
 NSInteger page=[snap[@"page"] integerValue];
 if(pendingPage>=0&&NSDate.date.timeIntervalSince1970-sentAt<2)page=pendingPage;
 if(!sendPage((page+1)%3))NSBeep();
}
static OSStatus handleBuddyKey(EventHandlerCallRef next,EventRef event,void *ctx){
 EventHotKeyID key;
 if(GetEventParameter(event,kEventParamDirectObject,typeEventHotKeyID,NULL,sizeof(key),NULL,&key)!=noErr||key.signature!='BudY'||key.id!=1)return eventNotHandledErr;
 cyclePage();return noErr;
}
@interface BuddyDeskControl : NSObject <WKScriptMessageHandlerWithReply>
@end
@implementation BuddyDeskControl
-(void)cycle:(id)sender {cyclePage();}
-(void)choosePage:(NSMenuItem*)item {
 if(!sendPage(item.tag))NSBeep();
}
-(void)prepareTray:(NSMenu*)menu {
 if(![menu isKindOfClass:NSMenu.class]||menu.numberOfItems<8)return;
 if(![@[@"退出",@"Quit"] containsObject:menu.itemArray.lastObject.title])return;
 if(![@[@"打开主窗口",@"打開主視窗",@"Open Window"] containsObject:[menu itemAtIndex:2].title])return;
 NSInteger start=3;
 if([menu itemAtIndex:start].action!=@selector(choosePage:)){
   [menu insertItem:NSMenuItem.separatorItem atIndex:start];
   NSMenuItem *cycle=[[NSMenuItem alloc] initWithTitle:@"下一页" action:@selector(cycle:) keyEquivalent:@""];
   cycle.target=self;
   [menu insertItem:cycle atIndex:start];
   for(NSInteger i=0;i<3;i++){
     NSMenuItem *item=[[NSMenuItem alloc] initWithTitle:@"" action:@selector(choosePage:) keyEquivalent:@""];
     item.tag=i; item.target=self;
     [menu insertItem:item atIndex:start+i];
   }
 }
 NSString *title=[menu itemAtIndex:2].title;
 NSString *label=[title isEqual:@"Open Window"]?@"Next page":[title isEqual:@"打開主視窗"]?@"下一頁":@"下一页";
 [menu itemAtIndex:start+3].title=hotKey?[label stringByAppendingString:@"    ⌃⌥⌘B"]:label;
 NSArray *names=[title isEqual:@"Open Window"]?@[@"Character",@"Resources",@"Quota"]:[title isEqual:@"打開主視窗"]?@[@"角色",@"資源",@"額度"]:@[@"角色",@"资源",@"额度"];
 NSData *data=[NSData dataWithContentsOfFile:[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"screen-preview.json"]];
 NSDictionary *snap=data?[NSJSONSerialization JSONObjectWithData:data options:0 error:nil]:nil;
 BOOL fresh=[snap isKindOfClass:NSDictionary.class]&&fabs(NSDate.date.timeIntervalSince1970-[snap[@"at"] doubleValue]/1000)<30;
 for(NSInteger i=0;i<3;i++){
   NSMenuItem *item=[menu itemAtIndex:start+i];
   item.title=names[i];
   item.state=fresh&&[snap[@"page"] isEqual:@(i)]?NSControlStateValueOn:NSControlStateValueOff;
 }
}
-(void)syncDock {
 BOOL shown=NO;
 for(NSWindow *w in NSApp.windows){
   if((w.styleMask&NSWindowStyleMaskTitled)&&![w isKindOfClass:NSPanel.class]&&(w.visible||w.miniaturized)){shown=YES;break;}
 }
 NSApplicationActivationPolicy target=shown?NSApplicationActivationPolicyRegular:NSApplicationActivationPolicyAccessory;
 if(NSApp.activationPolicy!=target){
   [NSApp setActivationPolicy:target];
   if(shown){
     NSApp.applicationIconImage=[[NSImage alloc] initWithContentsOfFile:[NSBundle.mainBundle pathForResource:@"Buddy" ofType:@"icns"]];
     [NSApp activateIgnoringOtherApps:YES];
   }
 }
}
-(void)watchTray {
 NSNotificationCenter *nc=NSNotificationCenter.defaultCenter;
 for(NSString *name in @[NSMenuDidAddItemNotification,NSMenuDidBeginTrackingNotification]){
   [nc addObserverForName:name object:nil queue:nil usingBlock:^(NSNotification *n){
     if([name isEqual:NSMenuDidBeginTrackingNotification])[self prepareTray:n.object];
     else if([n.object numberOfItems]==8)dispatch_async(dispatch_get_main_queue(),^{[self prepareTray:n.object];});
   }];
 }
 [NSTimer scheduledTimerWithTimeInterval:0.5 repeats:YES block:^(NSTimer *t){[self syncDock];}];
}

-(void)userContentController:(WKUserContentController*)ctrl didReceiveScriptMessage:(WKScriptMessage*)msg replyHandler:(void (^)(id,NSString*))reply {
 if(!msg.frameInfo.mainFrame||![msg.frameInfo.securityOrigin.protocol isEqual:@"tauri"]||![msg.frameInfo.securityOrigin.host isEqual:@"localhost"]||![msg.body isKindOfClass:NSNumber.class]){reply(nil,@"invalid");return;}
 if([msg.name isEqual:@"bandScreen"]){
  NSInteger index=[msg.body integerValue];
  BOOL written=sendPage(index);
  reply(@(written),nil);return;
 }
 BOOL v=[msg.body boolValue];
 if([msg.name isEqual:@"globalHotkey"]){
   BOOL previous=hotKey!=NULL;
   if(!setKey(v)){reply(nil,@"hotkey unavailable");return;}
   if(![(v?@"1":@"0") writeToFile:keyFile() atomically:YES encoding:NSUTF8StringEncoding error:nil]){
     setKey(previous);reply(nil,@"save failed");return;
   }
   reply(@(hotKey!=NULL),nil);return;
 }
 BOOL ok=[(v?@"1":@"0") writeToFile:([msg.name isEqual:@"quotaDisplay"]?quotaFile():file()) atomically:YES encoding:NSUTF8StringEncoding error:nil];
 reply(ok?@(v):nil,ok?nil:@"save failed");
}
-(void)visit:(NSView*)view {
 if([view isKindOfClass:WKWebView.class]){
 WKWebView *web=(WKWebView*)view;
 if(web.loading)return;
 if(![web.URL.scheme isEqual:@"tauri"]||![web.URL.host isEqual:@"localhost"])return;
 static NSHashTable *seen; if(!seen)seen=[NSHashTable weakObjectsHashTable];
 if(![seen containsObject:web]){
 WKContentWorld *world=[WKContentWorld worldWithName:@"BuddyDeskUI"];
 [web.configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:world name:@"deskHold"];
 [web.configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:world name:@"quotaDisplay"];
 [web.configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:world name:@"globalHotkey"];
 [web.configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:world name:@"bandScreen"];
 [seen addObject:web];
 }
 if(!web.window.visible)return;
 {
 WKContentWorld *world=[WKContentWorld worldWithName:@"BuddyDeskUI"];
 static NSString *base;
 if(!base)base=[NSString stringWithContentsOfFile:[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"control.js"] encoding:NSUTF8StringEncoding error:nil];
 NSString *src=base;
 NSString *snapshot=[NSString stringWithContentsOfFile:[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"screen-preview.json"] encoding:NSUTF8StringEncoding error:nil];
 if(snapshot.length>0&&snapshot.length<2048){
  NSString *encoded=[[snapshot dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0];
  src=[NSString stringWithFormat:@"window.deskData=JSON.parse(atob('%@'));\n%@",encoded,src];
 }
 src=[src stringByReplacingOccurrencesOfString:@"HOTKEY_START" withString:hotKey?@"true":@"false"];
 BOOL qoff=[[NSString stringWithContentsOfFile:quotaFile() encoding:NSUTF8StringEncoding error:nil] isEqual:@"0"];
 src=[src stringByReplacingOccurrencesOfString:@"QUOTA_START" withString:qoff?@"false":@"true"];
 BOOL off=[[NSString stringWithContentsOfFile:file() encoding:NSUTF8StringEncoding error:nil] isEqual:@"0"];
 [web evaluateJavaScript:[src stringByReplacingOccurrencesOfString:@"INITIAL" withString:off?@"false":@"true"] inFrame:nil inContentWorld:world completionHandler:nil];

 }
 return;
 }
 for(NSView *child in view.subviews)[self visit:child];
}
@end
#import <CoreGraphics/CoreGraphics.h>
static BOOL displaysDark(void){
 CGDirectDisplayID ids[64]; uint32_t count=0;
 if(CGGetOnlineDisplayList(64,ids,&count)!=kCGErrorSuccess)return NO;
 for(uint32_t i=0;i<count;i++)if(!CGDisplayIsAsleep(ids[i])&&CGDisplayIsActive(ids[i]))return NO;
 return YES;
}
static void powerFlag(BOOL dark){
 NSString *path=[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"mac-asleep.flag"];
 [(dark?@"1":@"0") writeToFile:path atomically:YES encoding:NSUTF8StringEncoding error:nil];
}
static void observeDisplay(void){
 NSNotificationCenter *nc=NSWorkspace.sharedWorkspace.notificationCenter;
 __block BOOL sleeping=NO;
 powerFlag(displaysDark());
 for(NSNotificationName name in @[NSWorkspaceScreensDidSleepNotification,NSWorkspaceWillSleepNotification,NSWorkspaceDidWakeNotification,NSWorkspaceScreensDidWakeNotification]){
  [nc addObserverForName:name object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note){
   if([note.name isEqual:NSWorkspaceWillSleepNotification])sleeping=YES;
   if([note.name isEqual:NSWorkspaceDidWakeNotification]||[note.name isEqual:NSWorkspaceScreensDidWakeNotification])sleeping=NO;
   if([note.name isEqual:NSWorkspaceScreensDidSleepNotification]||sleeping)powerFlag(YES);
   else if([note.name isEqual:NSWorkspaceScreensDidWakeNotification])powerFlag(NO);
   else powerFlag(displaysDark());
  }];
 }
}
__attribute__((constructor)) static void installDeskControl(void){
 if([NSProcessInfo.processInfo.arguments containsObject:@"--buddy-cli"])return;
 dispatch_async(dispatch_get_main_queue(),^{
 observeDisplay();
 dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2*NSEC_PER_SEC),dispatch_get_main_queue(),^{
   NSImage *icon=[[NSImage alloc] initWithContentsOfFile:[NSBundle.mainBundle pathForResource:@"Buddy" ofType:@"icns"]];
   if(icon){
     NSApp.applicationIconImage=icon;
   }
 });
 BuddyDeskControl *ctrl=[BuddyDeskControl new];
 EventTypeSpec keyEvent={kEventClassKeyboard,kEventHotKeyPressed};
 handlerReady=InstallApplicationEventHandler(handleBuddyKey,1,&keyEvent,NULL,NULL)==noErr;
 if(![[NSString stringWithContentsOfFile:keyFile() encoding:NSUTF8StringEncoding error:nil] isEqual:@"0"])setKey(YES);
 [ctrl watchTray];
 [NSTimer scheduledTimerWithTimeInterval:1.5 repeats:YES block:^(NSTimer*t){for(NSWindow *win in NSApp.windows)if(win.visible)[ctrl visit:win.contentView];}];
 });
}
