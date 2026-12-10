
var Module;

if (typeof Module === 'undefined') Module = eval('(function() { try { return Module || {} } catch(e) { return {} } })()');

if (!Module.expectedDataFileDownloads) {
  Module.expectedDataFileDownloads = 0;
  Module.finishedDataFileDownloads = 0;
}
Module.expectedDataFileDownloads++;
(function() {
 var loadPackage = function(metadata) {

  var PACKAGE_PATH;
  if (typeof window === 'object') {
    PACKAGE_PATH = window['encodeURIComponent'](window.location.pathname.toString().substring(0, window.location.pathname.toString().lastIndexOf('/')) + '/');
  } else if (typeof location !== 'undefined') {
      // worker
      PACKAGE_PATH = encodeURIComponent(location.pathname.toString().substring(0, location.pathname.toString().lastIndexOf('/')) + '/');
    } else {
      throw 'using preloaded data can only be done on a web page or in a web worker';
    }
    var PACKAGE_NAME = 'game.data';
    var REMOTE_PACKAGE_BASE = 'game.data';
    if (typeof Module['locateFilePackage'] === 'function' && !Module['locateFile']) {
      Module['locateFile'] = Module['locateFilePackage'];
      Module.printErr('warning: you defined Module.locateFilePackage, that has been renamed to Module.locateFile (using your locateFilePackage for now)');
    }
    var REMOTE_PACKAGE_NAME = typeof Module['locateFile'] === 'function' ?
    Module['locateFile'](REMOTE_PACKAGE_BASE) :
    ((Module['filePackagePrefixURL'] || '') + REMOTE_PACKAGE_BASE);

    var REMOTE_PACKAGE_SIZE = metadata.remote_package_size;
    var PACKAGE_UUID = metadata.package_uuid;

    function fetchRemotePackage(packageName, packageSize, callback, errback) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', packageName, true);
      xhr.responseType = 'arraybuffer';
      xhr.onprogress = function(event) {
        var url = packageName;
        var size = packageSize;
        if (event.total) size = event.total;
        if (event.loaded) {
          if (!xhr.addedTotal) {
            xhr.addedTotal = true;
            if (!Module.dataFileDownloads) Module.dataFileDownloads = {};
            Module.dataFileDownloads[url] = {
              loaded: event.loaded,
              total: size
            };
          } else {
            Module.dataFileDownloads[url].loaded = event.loaded;
          }
          var total = 0;
          var loaded = 0;
          var num = 0;
          for (var download in Module.dataFileDownloads) {
            var data = Module.dataFileDownloads[download];
            total += data.total;
            loaded += data.loaded;
            num++;
          }
          total = Math.ceil(total * Module.expectedDataFileDownloads/num);
          if (Module['setStatus']) Module['setStatus']('Downloading data... (' + loaded + '/' + total + ')');
        } else if (!Module.dataFileDownloads) {
          if (Module['setStatus']) Module['setStatus']('Downloading data...');
        }
      };
      xhr.onerror = function(event) {
        throw new Error("NetworkError for: " + packageName);
      }
      xhr.onload = function(event) {
        if (xhr.status == 200 || xhr.status == 304 || xhr.status == 206 || (xhr.status == 0 && xhr.response)) { // file URLs can return 0
          var packageData = xhr.response;
          callback(packageData);
        } else {
          throw new Error(xhr.statusText + " : " + xhr.responseURL);
        }
      };
      xhr.send(null);
    };

    function handleError(error) {
      console.error('package error:', error);
    };

    function runWithFS() {

      function assert(check, msg) {
        if (!check) throw msg + new Error().stack;
      }
      Module['FS_createPath']("/", "assets", true, true);
      Module['FS_createPath']("/assets", "fonts", true, true);
      Module['FS_createPath']("/", "data", true, true);
      Module['FS_createPath']("/data", "contracts", true, true);
      Module['FS_createPath']("/data", "customers", true, true);
      Module['FS_createPath']("/data", "economy", true, true);
      Module['FS_createPath']("/data", "furniture", true, true);
      Module['FS_createPath']("/data", "items", true, true);
      Module['FS_createPath']("/data", "localization", true, true);
      Module['FS_createPath']("/data", "rooms", true, true);
      Module['FS_createPath']("/data", "upgrades", true, true);
      Module['FS_createPath']("/", "src", true, true);
      Module['FS_createPath']("/src", "audio", true, true);
      Module['FS_createPath']("/src", "core", true, true);
      Module['FS_createPath']("/src", "rendering", true, true);
      Module['FS_createPath']("/src", "scenes", true, true);
      Module['FS_createPath']("/src", "systems", true, true);
      Module['FS_createPath']("/src", "ui", true, true);
      Module['FS_createPath']("/src", "utils", true, true);

      function DataRequest(start, end, crunched, audio) {
        this.start = start;
        this.end = end;
        this.crunched = crunched;
        this.audio = audio;
      }
      DataRequest.prototype = {
        requests: {},
        open: function(mode, name) {
          this.name = name;
          this.requests[name] = this;
          Module['addRunDependency']('fp ' + this.name);
        },
        send: function() {},
        onload: function() {
          var byteArray = this.byteArray.subarray(this.start, this.end);

          this.finish(byteArray);

        },
        finish: function(byteArray) {
          var that = this;

        Module['FS_createDataFile'](this.name, null, byteArray, true, true, true); // canOwn this data in the filesystem, it is a slide into the heap that will never change
        Module['removeRunDependency']('fp ' + that.name);

        this.requests[this.name] = null;
      }
    };

    var files = metadata.files;
    for (i = 0; i < files.length; ++i) {
      new DataRequest(files[i].start, files[i].end, files[i].crunched, files[i].audio).open('GET', files[i].filename);
    }


    var indexedDB; try { indexedDB = window.indexedDB || window.mozIndexedDB || window.webkitIndexedDB || window.msIndexedDB; } catch (e) { indexedDB = undefined; }
    var IDB_RO = "readonly";
    var IDB_RW = "readwrite";
    var DB_NAME = "EM_PRELOAD_CACHE";
    var DB_VERSION = 1;
    var METADATA_STORE_NAME = 'METADATA';
    var PACKAGE_STORE_NAME = 'PACKAGES';
    function openDatabase(callback, errback) {
      try {
        var openRequest = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (e) {
        return errback(e);
      }
      openRequest.onupgradeneeded = function(event) {
        var db = event.target.result;

        if(db.objectStoreNames.contains(PACKAGE_STORE_NAME)) {
          db.deleteObjectStore(PACKAGE_STORE_NAME);
        }
        var packages = db.createObjectStore(PACKAGE_STORE_NAME);

        if(db.objectStoreNames.contains(METADATA_STORE_NAME)) {
          db.deleteObjectStore(METADATA_STORE_NAME);
        }
        var metadata = db.createObjectStore(METADATA_STORE_NAME);
      };
      openRequest.onsuccess = function(event) {
        var db = event.target.result;
        callback(db);
      };
      openRequest.onerror = function(error) {
        errback(error);
      };
    };

    /* Check if there's a cached package, and if so whether it's the latest available */
    function checkCachedPackage(db, packageName, callback, errback) {
      var transaction = db.transaction([METADATA_STORE_NAME], IDB_RO);
      var metadata = transaction.objectStore(METADATA_STORE_NAME);

      var getRequest = metadata.get("metadata/" + packageName);
      getRequest.onsuccess = function(event) {
        var result = event.target.result;
        if (!result) {
          return callback(false);
        } else {
          return callback(PACKAGE_UUID === result.uuid);
        }
      };
      getRequest.onerror = function(error) {
        errback(error);
      };
    };

    function fetchCachedPackage(db, packageName, callback, errback) {
      var transaction = db.transaction([PACKAGE_STORE_NAME], IDB_RO);
      var packages = transaction.objectStore(PACKAGE_STORE_NAME);

      var getRequest = packages.get("package/" + packageName);
      getRequest.onsuccess = function(event) {
        var result = event.target.result;
        callback(result);
      };
      getRequest.onerror = function(error) {
        errback(error);
      };
    };

    function cacheRemotePackage(db, packageName, packageData, packageMeta, callback, errback) {
      var transaction_packages = db.transaction([PACKAGE_STORE_NAME], IDB_RW);
      var packages = transaction_packages.objectStore(PACKAGE_STORE_NAME);

      var putPackageRequest = packages.put(packageData, "package/" + packageName);
      putPackageRequest.onsuccess = function(event) {
        var transaction_metadata = db.transaction([METADATA_STORE_NAME], IDB_RW);
        var metadata = transaction_metadata.objectStore(METADATA_STORE_NAME);
        var putMetadataRequest = metadata.put(packageMeta, "metadata/" + packageName);
        putMetadataRequest.onsuccess = function(event) {
          callback(packageData);
        };
        putMetadataRequest.onerror = function(error) {
          errback(error);
        };
      };
      putPackageRequest.onerror = function(error) {
        errback(error);
      };
    };

    function processPackageData(arrayBuffer) {
      Module.finishedDataFileDownloads++;
      assert(arrayBuffer, 'Loading data file failed.');
      assert(arrayBuffer instanceof ArrayBuffer, 'bad input to processPackageData');
      var byteArray = new Uint8Array(arrayBuffer);
      var curr;

        // copy the entire loaded file into a spot in the heap. Files will refer to slices in that. They cannot be freed though
        // (we may be allocating before malloc is ready, during startup).
        if (Module['SPLIT_MEMORY']) Module.printErr('warning: you should run the file packager with --no-heap-copy when SPLIT_MEMORY is used, otherwise copying into the heap may fail due to the splitting');
        var ptr = Module['getMemory'](byteArray.length);
        Module['HEAPU8'].set(byteArray, ptr);
        DataRequest.prototype.byteArray = Module['HEAPU8'].subarray(ptr, ptr+byteArray.length);

        var files = metadata.files;
        for (i = 0; i < files.length; ++i) {
          DataRequest.prototype.requests[files[i].filename].onload();
        }
        Module['removeRunDependency']('datafile_game.data');

      };
      Module['addRunDependency']('datafile_game.data');

      if (!Module.preloadResults) Module.preloadResults = {};

      function preloadFallback(error) {
        console.error(error);
        console.error('falling back to default preload behavior');
        fetchRemotePackage(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE, processPackageData, handleError);
      };

      openDatabase(
        function(db) {
          checkCachedPackage(db, PACKAGE_PATH + PACKAGE_NAME,
            function(useCached) {
              Module.preloadResults[PACKAGE_NAME] = {fromCache: useCached};
              if (useCached) {
                console.info('loading ' + PACKAGE_NAME + ' from cache');
                fetchCachedPackage(db, PACKAGE_PATH + PACKAGE_NAME, processPackageData, preloadFallback);
              } else {
                console.info('loading ' + PACKAGE_NAME + ' from remote');
                fetchRemotePackage(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE,
                  function(packageData) {
                    cacheRemotePackage(db, PACKAGE_PATH + PACKAGE_NAME, packageData, {uuid:PACKAGE_UUID}, processPackageData,
                      function(error) {
                        console.error(error);
                        processPackageData(packageData);
                      });
                  }
                  , preloadFallback);
              }
            }
            , preloadFallback);
        }
        , preloadFallback);

      if (Module['setStatus']) Module['setStatus']('Downloading...');

    }
    if (Module['calledRun']) {
      runWithFS();
    } else {
      if (!Module['preRun']) Module['preRun'] = [];
      Module["preRun"].push(runWithFS); // FS is not initialized yet, wait for it
    }

  }
  loadPackage({"package_uuid":"8b43ba3d-a951-400f-9c29-0c764eaa90ca","remote_package_size":10165501,"files":[{"filename":"/assets/fonts/NotoSansKR-Bold.otf","crunched":0,"start":0,"end":4816044,"audio":false},{"filename":"/assets/fonts/NotoSansKR-Regular.otf","crunched":0,"start":4816044,"end":9460792,"audio":false},{"filename":"/assets/fonts/OFL.txt","crunched":0,"start":9460792,"end":9465298,"audio":false},{"filename":"/conf.lua","crunched":0,"start":9465298,"end":9466496,"audio":false},{"filename":"/data/contracts/contracts.lua","crunched":0,"start":9466496,"end":9478698,"audio":false},{"filename":"/data/contracts/master.lua","crunched":0,"start":9478698,"end":9484095,"audio":false},{"filename":"/data/customers/customers.lua","crunched":0,"start":9484095,"end":9485096,"audio":false},{"filename":"/data/economy/economy.lua","crunched":0,"start":9485096,"end":9486291,"audio":false},{"filename":"/data/furniture/furniture.lua","crunched":0,"start":9486291,"end":9496965,"audio":false},{"filename":"/data/items/collection.lua","crunched":0,"start":9496965,"end":9497930,"audio":false},{"filename":"/data/items/items.lua","crunched":0,"start":9497930,"end":9512499,"audio":false},{"filename":"/data/localization/en.lua","crunched":0,"start":9512499,"end":9539157,"audio":false},{"filename":"/data/localization/ko.lua","crunched":0,"start":9539157,"end":9569279,"audio":false},{"filename":"/data/rooms/home_player.lua","crunched":0,"start":9569279,"end":9571023,"audio":false},{"filename":"/data/rooms/index.lua","crunched":0,"start":9571023,"end":9571185,"audio":false},{"filename":"/data/rooms/master_rooms.lua","crunched":0,"start":9571185,"end":9578002,"audio":false},{"filename":"/data/rooms/room_juno.lua","crunched":0,"start":9578002,"end":9582881,"audio":false},{"filename":"/data/rooms/studio_mina.lua","crunched":0,"start":9582881,"end":9588079,"audio":false},{"filename":"/data/rooms/studio_seoyeon.lua","crunched":0,"start":9588079,"end":9592464,"audio":false},{"filename":"/data/rooms/templates.lua","crunched":0,"start":9592464,"end":9598658,"audio":false},{"filename":"/data/upgrades/tools.lua","crunched":0,"start":9598658,"end":9600048,"audio":false},{"filename":"/main.lua","crunched":0,"start":9600048,"end":9601095,"audio":false},{"filename":"/src/audio/synth.lua","crunched":0,"start":9601095,"end":9618095,"audio":false},{"filename":"/src/config.lua","crunched":0,"start":9618095,"end":9618650,"audio":false},{"filename":"/src/core/asset_manager.lua","crunched":0,"start":9618650,"end":9623054,"audio":false},{"filename":"/src/core/audio_manager.lua","crunched":0,"start":9623054,"end":9629080,"audio":false},{"filename":"/src/core/camera.lua","crunched":0,"start":9629080,"end":9635341,"audio":false},{"filename":"/src/core/event_bus.lua","crunched":0,"start":9635341,"end":9635922,"audio":false},{"filename":"/src/core/game.lua","crunched":0,"start":9635922,"end":9650006,"audio":false},{"filename":"/src/core/input_manager.lua","crunched":0,"start":9650006,"end":9657233,"audio":false},{"filename":"/src/core/localization.lua","crunched":0,"start":9657233,"end":9658360,"audio":false},{"filename":"/src/core/save_manager.lua","crunched":0,"start":9658360,"end":9662065,"audio":false},{"filename":"/src/core/scene_manager.lua","crunched":0,"start":9662065,"end":9665207,"audio":false},{"filename":"/src/core/settings_manager.lua","crunched":0,"start":9665207,"end":9666525,"audio":false},{"filename":"/src/core/tween.lua","crunched":0,"start":9666525,"end":9667904,"audio":false},{"filename":"/src/core/viewport.lua","crunched":0,"start":9667904,"end":9669355,"audio":false},{"filename":"/src/core/web_window.lua","crunched":0,"start":9669355,"end":9670775,"audio":false},{"filename":"/src/rendering/furniture_art.lua","crunched":0,"start":9670775,"end":9685351,"audio":false},{"filename":"/src/rendering/iso_draw.lua","crunched":0,"start":9685351,"end":9693620,"audio":false},{"filename":"/src/rendering/iso_furniture.lua","crunched":0,"start":9693620,"end":9724214,"audio":false},{"filename":"/src/rendering/iso_items.lua","crunched":0,"start":9724214,"end":9753569,"audio":false},{"filename":"/src/rendering/iso_room.lua","crunched":0,"start":9753569,"end":9783370,"audio":false},{"filename":"/src/rendering/item_art.lua","crunched":0,"start":9783370,"end":9816109,"audio":false},{"filename":"/src/rendering/item_sprites.lua","crunched":0,"start":9816109,"end":9818953,"audio":false},{"filename":"/src/rendering/painter.lua","crunched":0,"start":9818953,"end":9823972,"audio":false},{"filename":"/src/rendering/palette.lua","crunched":0,"start":9823972,"end":9828082,"audio":false},{"filename":"/src/rendering/room_art.lua","crunched":0,"start":9828082,"end":9833799,"audio":false},{"filename":"/src/rendering/room_renderer.lua","crunched":0,"start":9833799,"end":9850697,"audio":false},{"filename":"/src/rendering/ui_art.lua","crunched":0,"start":9850697,"end":9860647,"audio":false},{"filename":"/src/scenes/board_scene.lua","crunched":0,"start":9860647,"end":9875021,"audio":false},{"filename":"/src/scenes/collection_scene.lua","crunched":0,"start":9875021,"end":9877947,"audio":false},{"filename":"/src/scenes/credits_scene.lua","crunched":0,"start":9877947,"end":9879595,"audio":false},{"filename":"/src/scenes/result_scene.lua","crunched":0,"start":9879595,"end":9889231,"audio":false},{"filename":"/src/scenes/room_scene.lua","crunched":0,"start":9889231,"end":9963342,"audio":false},{"filename":"/src/scenes/shop_scene.lua","crunched":0,"start":9963342,"end":9968930,"audio":false},{"filename":"/src/scenes/title_scene.lua","crunched":0,"start":9968930,"end":9974651,"audio":false},{"filename":"/src/systems/actions.lua","crunched":0,"start":9974651,"end":9984175,"audio":false},{"filename":"/src/systems/catalog_system.lua","crunched":0,"start":9984175,"end":9987740,"audio":false},{"filename":"/src/systems/collection_system.lua","crunched":0,"start":9987740,"end":9988372,"audio":false},{"filename":"/src/systems/content.lua","crunched":0,"start":9988372,"end":9990673,"audio":false},{"filename":"/src/systems/contract_system.lua","crunched":0,"start":9990673,"end":9997933,"audio":false},{"filename":"/src/systems/hint_system.lua","crunched":0,"start":9997933,"end":10000252,"audio":false},{"filename":"/src/systems/home_system.lua","crunched":0,"start":10000252,"end":10002451,"audio":false},{"filename":"/src/systems/interaction_system.lua","crunched":0,"start":10002451,"end":10004993,"audio":false},{"filename":"/src/systems/master_system.lua","crunched":0,"start":10004993,"end":10009348,"audio":false},{"filename":"/src/systems/objective_system.lua","crunched":0,"start":10009348,"end":10019444,"audio":false},{"filename":"/src/systems/placement_system.lua","crunched":0,"start":10019444,"end":10035279,"audio":false},{"filename":"/src/systems/procedural_generator.lua","crunched":0,"start":10035279,"end":10047357,"audio":false},{"filename":"/src/systems/progression_system.lua","crunched":0,"start":10047357,"end":10050799,"audio":false},{"filename":"/src/systems/puzzle_validator.lua","crunched":0,"start":10050799,"end":10067950,"audio":false},{"filename":"/src/systems/reward_system.lua","crunched":0,"start":10067950,"end":10070742,"audio":false},{"filename":"/src/systems/room_layout.lua","crunched":0,"start":10070742,"end":10079258,"audio":false},{"filename":"/src/systems/tutorial_system.lua","crunched":0,"start":10079258,"end":10081790,"audio":false},{"filename":"/src/systems/undo_redo_system.lua","crunched":0,"start":10081790,"end":10083155,"audio":false},{"filename":"/src/systems/world.lua","crunched":0,"start":10083155,"end":10100017,"audio":false},{"filename":"/src/ui/catalog_overlay.lua","crunched":0,"start":10100017,"end":10105749,"audio":false},{"filename":"/src/ui/confirm_overlay.lua","crunched":0,"start":10105749,"end":10107460,"audio":false},{"filename":"/src/ui/objective_panel.lua","crunched":0,"start":10107460,"end":10112255,"audio":false},{"filename":"/src/ui/settings_overlay.lua","crunched":0,"start":10112255,"end":10122549,"audio":false},{"filename":"/src/ui/storage_panel.lua","crunched":0,"start":10122549,"end":10133646,"audio":false},{"filename":"/src/ui/ui.lua","crunched":0,"start":10133646,"end":10143157,"audio":false},{"filename":"/src/utils/bit_fallback.lua","crunched":0,"start":10143157,"end":10144396,"audio":false},{"filename":"/src/utils/grid_utils.lua","crunched":0,"start":10144396,"end":10147112,"audio":false},{"filename":"/src/utils/iso.lua","crunched":0,"start":10147112,"end":10152986,"audio":false},{"filename":"/src/utils/math_utils.lua","crunched":0,"start":10152986,"end":10154288,"audio":false},{"filename":"/src/utils/random_utils.lua","crunched":0,"start":10154288,"end":10156316,"audio":false},{"filename":"/src/utils/serialization.lua","crunched":0,"start":10156316,"end":10163480,"audio":false},{"filename":"/src/utils/table_utils.lua","crunched":0,"start":10163480,"end":10165501,"audio":false}]});

})();
